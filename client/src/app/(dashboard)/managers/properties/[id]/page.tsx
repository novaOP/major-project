"use client";

import Header from "@/components/Header";
import Loading from "@/components/Loading";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useGetPaymentsQuery,
  useGetPropertyLeasesQuery,
  useGetPropertyQuery,
  useUpdatePropertyPhotosMutation,
} from "@/state/api";
import { ArrowDownToLine, ArrowLeft, Check, Download } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import React, { useCallback, useMemo, useState } from "react";
import { FilePond, registerPlugin } from "react-filepond";
import "filepond/dist/filepond.min.css";
import FilePondPluginImagePreview from "filepond-plugin-image-preview";
import FilePondPluginImageExifOrientation from "filepond-plugin-image-exif-orientation";
import "filepond-plugin-image-preview/dist/filepond-plugin-image-preview.css";

registerPlugin(FilePondPluginImageExifOrientation, FilePondPluginImagePreview);

const PropertyTenants = () => {
  const { id } = useParams();
  const propertyId = Number(id);

  const { data: property, isLoading: propertyLoading } =
    useGetPropertyQuery(propertyId);
  const { data: leases, isLoading: leasesLoading } =
    useGetPropertyLeasesQuery(propertyId);
  const { data: payments, isLoading: paymentsLoading } =
    useGetPaymentsQuery(propertyId);
  const [updatePhotos] = useUpdatePropertyPhotosMutation();

  const [photos, setPhotos] = useState<string[]>(property?.photoUrls || []);

  React.useEffect(() => {
    setPhotos(property?.photoUrls || []);
  }, [property?.photoUrls]);

  const handleUpdatePhotos = useCallback(
    async (urls: string[]) => {
      setPhotos(urls);
      await updatePhotos({ id: propertyId, photoUrls: urls });
    },
    [propertyId, updatePhotos]
  );

  if (propertyLoading || leasesLoading || paymentsLoading) return <Loading />;

  const getCurrentMonthPaymentStatus = (leaseId: number) => {
    const currentDate = new Date();
    const currentMonthPayment = payments?.find(
      (payment) =>
        payment.leaseId === leaseId &&
        new Date(payment.dueDate).getMonth() === currentDate.getMonth() &&
        new Date(payment.dueDate).getFullYear() === currentDate.getFullYear()
    );
    return currentMonthPayment?.paymentStatus || "Not Paid";
  };

  return (
    <div className="dashboard-container">
      {/* Back to properties page */}
      <Link
        href="/managers/properties"
        className="flex items-center mb-4 hover:text-primary-500"
        scroll={false}
      >
        <ArrowLeft className="w-4 h-4 mr-2" />
        <span>Back to Properties</span>
      </Link>

      <Header
        title={property?.name || "My Property"}
        subtitle="Manage tenants and leases for this property"
      />

      <div className="w-full space-y-6">
        {/* Manage Photos */}
        <div className="bg-white rounded-xl shadow-md overflow-hidden p-6">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h2 className="text-2xl font-bold mb-1">Manage Photos</h2>
              <p className="text-sm text-gray-500">
                Upload, remove, and reorder property photos.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
            {(photos || []).map((url) => (
              <div key={url} className="relative w-full aspect-video bg-gray-50">
                <Image src={url} alt="Property photo" fill className="object-cover rounded" />
              </div>
            ))}
          </div>
          <FilePond
            allowMultiple
            credits={false}
            labelIdle={`Drag & Drop your images or <span class="filepond--label-action">Browse</span>`}
            server={{
              process: async (
                _fieldName,
                file,
                _metadata,
                load,
                error,
                progress
              ) => {
                try {
                  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL as string;
                  const authRes = await fetch(`${baseUrl}/imagekit/auth`);
                  if (!authRes.ok) throw new Error("Auth failed");
                  const { token, signature, expire, publicKey } = await authRes.json();

                  const data = new FormData();
                  data.append("file", file);
                  data.append("fileName", file.name);
                  data.append("publicKey", publicKey);
                  data.append("signature", signature);
                  data.append("expire", String(expire));
                  data.append("token", token);
                  const folder = process.env.NEXT_PUBLIC_IMAGEKIT_FOLDER || "/properties";
                  data.append("folder", folder);

                  const xhr = new XMLHttpRequest();
                  xhr.open("POST", "https://upload.imagekit.io/api/v1/files/upload");
                  xhr.upload.onprogress = (e) => {
                    if (e.lengthComputable) progress(e.lengthComputable, e.loaded, e.total);
                  };
                  xhr.onload = async () => {
                    if (xhr.status >= 200 && xhr.status < 300) {
                      try {
                        const resp = JSON.parse(xhr.responseText);
                        const url: string = resp.url;
                        const updated = [...photos, url];
                        await handleUpdatePhotos(updated);
                        load(resp.fileId);
                      } catch (e) {
                        error("Upload parse error");
                      }
                    } else {
                      error("Upload failed");
                    }
                  };
                  xhr.onerror = () => error("Network error");
                  xhr.send(data);

                  return { abort: () => xhr.abort() };
                } catch (e) {
                  error("Upload error");
                  return { abort: () => {} } as any;
                }
              },
              revert: async (_uniqueId, load) => {
                // no remote delete; user can remove via UI below
                load();
              },
            }}
          />
          <div className="mt-4 flex flex-wrap gap-2">
            {(photos || []).map((url) => (
              <button
                key={`remove-${url}`}
                className="px-3 py-1 text-sm border rounded"
                onClick={async () => {
                  const updated = photos.filter((u) => u !== url);
                  await handleUpdatePhotos(updated);
                }}
              >
                Remove
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 bg-white rounded-xl shadow-md overflow-hidden p-6">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h2 className="text-2xl font-bold mb-1">Tenants Overview</h2>
              <p className="text-sm text-gray-500">
                Manage and view all tenants for this property.
              </p>
            </div>
            <div>
              <button
                className={`bg-white border border-gray-300 text-gray-700 py-2
              px-4 rounded-md flex items-center justify-center hover:bg-primary-700 hover:text-primary-50`}
              >
                <Download className="w-5 h-5 mr-2" />
                <span>Download All</span>
              </button>
            </div>
          </div>
          <hr className="mt-4 mb-1" />
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tenant</TableHead>
                  <TableHead>Lease Period</TableHead>
                  <TableHead>Monthly Rent</TableHead>
                  <TableHead>Current Month Status</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leases?.map((lease) => (
                  <TableRow key={lease.id} className="h-24">
                    <TableCell>
                      <div className="flex items-center space-x-3">
                        <Image
                          src="/landing-i1.png"
                          alt={lease.tenant.name}
                          width={40}
                          height={40}
                          className="rounded-full"
                        />
                        <div>
                          <div className="font-semibold">
                            {lease.tenant.name}
                          </div>
                          <div className="text-sm text-gray-500">
                            {lease.tenant.email}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div>
                        {new Date(lease.startDate).toLocaleDateString()} -
                      </div>
                      <div>{new Date(lease.endDate).toLocaleDateString()}</div>
                    </TableCell>
                    <TableCell>₹{lease.rent.toLocaleString()}</TableCell>
                    <TableCell>
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-semibold ${
                          getCurrentMonthPaymentStatus(lease.id) === "Paid"
                            ? "bg-green-100 text-green-800 border-green-300"
                            : "bg-red-100 text-red-800 border-red-300"
                        }`}
                      >
                        {getCurrentMonthPaymentStatus(lease.id) === "Paid" && (
                          <Check className="w-4 h-4 inline-block mr-1" />
                        )}
                        {getCurrentMonthPaymentStatus(lease.id)}
                      </span>
                    </TableCell>
                    <TableCell>{lease.tenant.phoneNumber}</TableCell>
                    <TableCell>
                      <button
                        className={`border border-gray-300 text-gray-700 py-2 px-4 rounded-md flex 
                      items-center justify-center font-semibold hover:bg-primary-700 hover:text-primary-50`}
                      >
                        <ArrowDownToLine className="w-4 h-4 mr-1" />
                        Download Agreement
                      </button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PropertyTenants;
