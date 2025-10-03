import { Request, Response } from "express";
import { PrismaClient, Prisma } from "@prisma/client";
import { wktToGeoJSON } from "@terraformer/wkt";
import axios from "axios";

const prisma = new PrismaClient();

export const getProperties = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const {
      favoriteIds,
      priceMin,
      priceMax,
      beds,
      baths,
      propertyType,
      squareFeetMin,
      squareFeetMax,
      amenities,
      availableFrom,
      latitude,
      longitude,
      location, // Add location parameter for city-based search
    } = req.query;

    let whereConditions: Prisma.Sql[] = [];

    if (favoriteIds) {
      const favoriteIdsArray = (favoriteIds as string).split(",").map(Number);
      whereConditions.push(
        Prisma.sql`p.id IN (${Prisma.join(favoriteIdsArray)})`
      );
    }

    if (priceMin) {
      whereConditions.push(
        Prisma.sql`p."pricePerMonth" >= ${Number(priceMin)}`
      );
    }

    if (priceMax) {
      whereConditions.push(
        Prisma.sql`p."pricePerMonth" <= ${Number(priceMax)}`
      );
    }

    if (beds && beds !== "any") {
      whereConditions.push(Prisma.sql`p.beds >= ${Number(beds)}`);
    }

    if (baths && baths !== "any") {
      whereConditions.push(Prisma.sql`p.baths >= ${Number(baths)}`);
    }

    if (squareFeetMin) {
      whereConditions.push(
        Prisma.sql`p."squareFeet" >= ${Number(squareFeetMin)}`
      );
    }

    if (squareFeetMax) {
      whereConditions.push(
        Prisma.sql`p."squareFeet" <= ${Number(squareFeetMax)}`
      );
    }

    if (propertyType && propertyType !== "any") {
      whereConditions.push(
        Prisma.sql`p."propertyType" = ${propertyType}::"PropertyType"`
      );
    }

    if (amenities && amenities !== "any") {
      const amenitiesArray = (amenities as string).split(",");
      whereConditions.push(Prisma.sql`p.amenities @> ${amenitiesArray}`);
    }

    if (availableFrom && availableFrom !== "any") {
      const availableFromDate =
        typeof availableFrom === "string" ? availableFrom : null;
      if (availableFromDate) {
        const date = new Date(availableFromDate);
        if (!isNaN(date.getTime())) {
          whereConditions.push(
            Prisma.sql`EXISTS (
              SELECT 1 FROM "Lease" l 
              WHERE l."propertyId" = p.id 
              AND l."startDate" <= ${date.toISOString()}
            )`
          );
        }
      }
    }

    // Add city, state, and country-based filtering
    if (location && location !== "any") {
      whereConditions.push(
        Prisma.sql`(
          LOWER(l.city) LIKE LOWER(${'%' + location + '%'}) OR
          LOWER(l.state) LIKE LOWER(${'%' + location + '%'}) OR
          LOWER(l.country) LIKE LOWER(${'%' + location + '%'})
        )`
      );
    }

    // Only use coordinate-based filtering if no location is specified or if coordinates are very close
    if (latitude && longitude && (!location || location === "any")) {
      const lat = parseFloat(latitude as string);
      const lng = parseFloat(longitude as string);
      const radiusInKilometers = 1000;
      const degrees = radiusInKilometers / 111; // Converts kilometers to degrees

      whereConditions.push(
        Prisma.sql`ST_DWithin(
          l.coordinates::geometry,
          ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326),
          ${degrees}
        )`
      );
    }

    const completeQuery = Prisma.sql`
      SELECT 
        p.*,
        json_build_object(
          'id', l.id,
          'address', l.address,
          'city', l.city,
          'state', l.state,
          'country', l.country,
          'postalCode', l."postalCode",
          'coordinates', json_build_object(
            'longitude', ST_X(l."coordinates"::geometry),
            'latitude', ST_Y(l."coordinates"::geometry)
          )
        ) as location
      FROM "Property" p
      JOIN "Location" l ON p."locationId" = l.id
      ${
        whereConditions.length > 0
          ? Prisma.sql`WHERE ${Prisma.join(whereConditions, " AND ")}`
          : Prisma.empty
      }
    `;

    const properties = await prisma.$queryRaw(completeQuery);

    res.json(properties);
  } catch (error: any) {
    res
      .status(500)
      .json({ message: `Error retrieving properties: ${error.message}` });
  }
};

export const getProperty = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { id } = req.params;
    const property = await prisma.property.findUnique({
      where: { id: Number(id) },
      include: {
        location: true,
        manager: true,
      },
    });

    if (property) {
      const coordinates: { coordinates: string }[] =
        await prisma.$queryRaw`SELECT ST_asText(coordinates) as coordinates from "Location" where id = ${property.location.id}`;

      const geoJSON: any = wktToGeoJSON(coordinates[0]?.coordinates || "");
      const longitude = geoJSON.coordinates[0];
      const latitude = geoJSON.coordinates[1];

      const propertyWithCoordinates = {
        ...property,
        location: {
          ...property.location,
          coordinates: {
            longitude,
            latitude,
          },
        },
      };
      res.json(propertyWithCoordinates);
    }
  } catch (err: any) {
    res
      .status(500)
      .json({ message: `Error retrieving property: ${err.message}` });
  }
};

export const createProperty = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const {
      address,
      city,
      state,
      country,
      postalCode,
      managerCognitoId,
      photoUrls: photoUrlsRaw,
      ...propertyData
    } = req.body as any;

    // Accept photoUrls as array or JSON string
    let photoUrls: string[] = [];
    if (Array.isArray(photoUrlsRaw)) {
      photoUrls = photoUrlsRaw as string[];
    } else if (typeof photoUrlsRaw === "string") {
      try {
        const parsed = JSON.parse(photoUrlsRaw);
        if (Array.isArray(parsed)) photoUrls = parsed;
      } catch {
        // single string URL
        photoUrls = [photoUrlsRaw];
      }
    }

    // Fallback geocoding logic
    let longitude, latitude;
    let geocodingAttempts = [
      { params: { street: address, city, state, country, postalcode: postalCode }, label: 'full address' },
      { params: { city, state, country }, label: 'city+state+country' },
      { params: { city, country }, label: 'city+country' },
      { params: { country }, label: 'country only' },
    ];
    let found = false;
    for (const attempt of geocodingAttempts) {
      // Remove undefined values from params
      const params = Object.fromEntries(Object.entries({
        ...attempt.params,
        format: "json",
        limit: "1",
      }).filter(([_, v]) => v !== undefined && v !== null && v !== ""));
      const geocodingUrl = `https://nominatim.openstreetmap.org/search?${new URLSearchParams(params).toString()}`;
      console.log(`[Geocoding] Trying ${attempt.label}: ${geocodingUrl}`);
      try {
    const geocodingResponse = await axios.get(geocodingUrl, {
      headers: {
        "User-Agent": "RealEstateApp (justsomedummyemail@gmail.com)",
      },
    });
        const geocodingData = geocodingResponse.data;
        if (geocodingData && geocodingData[0] && geocodingData[0].lon && geocodingData[0].lat) {
          longitude = parseFloat(geocodingData[0].lon);
          latitude = parseFloat(geocodingData[0].lat);
          found = true;
          break;
        }
      } catch (err: any) {
        console.error(`[Geocoding] Error for ${attempt.label}:`, err.message);
      }
    }
    // Allow manual coordinates as a last resort
    if (!found) {
      if ((propertyData as any).longitude && (propertyData as any).latitude) {
        longitude = parseFloat((propertyData as any).longitude);
        latitude = parseFloat((propertyData as any).latitude);
        found = true;
        console.log('[Geocoding] Used manual coordinates from request body.');
      }
    }
    if (!found) {
      res.status(400).json({ message: "Geocoding failed: Could not determine coordinates for the given address or provided coordinates." });
      return;
    }

    // Insert location using raw SQL to handle PostGIS coordinates
    const result = await prisma.$queryRaw<
      { id: number }[]
    >(
      Prisma.sql`INSERT INTO "Location" (address, city, state, country, "postalCode", coordinates)
      VALUES (${address}, ${city}, ${state}, ${country}, ${postalCode}, ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326))
        RETURNING id;`
    );
    const locationId = result[0].id;

    // Convert numeric and boolean fields from strings to correct types
    const parseNumber = (val: any) => (val !== undefined ? Number(val) : undefined);
    const parseBool = (val: any) => {
      if (typeof val === "boolean") return val;
      if (typeof val === "string") return val === "true";
      return false;
    };
    const parseArray = (val: any) => {
      if (Array.isArray(val)) return val;
      if (typeof val === "string") {
        try {
          const arr = JSON.parse(val);
          if (Array.isArray(arr)) return arr;
        } catch {}
      }
      return [];
    };

    const typedPropertyData = {
      name: (propertyData as any).name,
      description: (propertyData as any).description,
      pricePerMonth: parseNumber((propertyData as any).pricePerMonth) ?? 0,
      securityDeposit: parseNumber((propertyData as any).securityDeposit) ?? 0,
      applicationFee: parseNumber((propertyData as any).applicationFee) ?? 0,
      isPetsAllowed: parseBool((propertyData as any).isPetsAllowed),
      isParkingIncluded: parseBool((propertyData as any).isParkingIncluded),
      beds: parseNumber((propertyData as any).beds) ?? 0,
      baths: parseNumber((propertyData as any).baths) ?? 0,
      squareFeet: parseNumber((propertyData as any).squareFeet) ?? 0,
      propertyType: (propertyData as any).propertyType,
      amenities: parseArray((propertyData as any).amenities),
      highlights: parseArray((propertyData as any).highlights),
    };

    const property = await prisma.property.create({
      data: {
        ...typedPropertyData,
        photoUrls,
        locationId,
        managerCognitoId,
      },
    });

    res.status(201).json(property);
  } catch (err: any) {
    res.status(500).json({ message: `Error creating property: ${err.message}` });
  }
};

export const getPropertyLeases = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { propertyId } = req.params;
    const leases = await prisma.lease.findMany({
      where: { propertyId: Number(propertyId) },
      include: {
        tenant: true,
        payments: true,
      },
    });
    res.json(leases);
  } catch (err: any) {
    res.status(500).json({ message: `Error retrieving leases: ${err.message}` });
  }
};

export const deleteProperty = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { id } = req.params;
    // Delete related applications, leases, and payments if needed
    await prisma.application.deleteMany({ where: { propertyId: Number(id) } });
    await prisma.lease.deleteMany({ where: { propertyId: Number(id) } });
    // Delete the property
    await prisma.property.delete({ where: { id: Number(id) } });
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ message: `Error deleting property: ${err.message}` });
  }
};

export const updatePropertyPhotos = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { id } = req.params;
    const { photoUrls } = req.body as { photoUrls?: string[] };
    const urls: string[] = Array.isArray(photoUrls) ? photoUrls : [];

    const updated = await prisma.property.update({
      where: { id: Number(id) },
      data: { photoUrls: urls },
    });

    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ message: `Error updating photos: ${err.message}` });
  }
};
