
import {
    BlobServiceClient,
    StorageSharedKeyCredential,
    BlobSASPermissions,
    generateBlobSASQueryParameters
} from "@azure/storage-blob";

import { randomUUID } from "crypto";
import path from "path";

const accountName = process.env.AZURE_STORAGE_ACCOUNT;
const accountKey = process.env.AZURE_STORAGE_KEY;

if (!accountName || !accountKey) {
    throw new Error("Azure Storage credentials are missing.");
}

const credential = new StorageSharedKeyCredential(
    accountName,
    accountKey
);

const blobServiceClient = new BlobServiceClient(
    `https://${accountName}.blob.core.windows.net`,
    credential
);

const containerName =
    process.env.AZURE_STORAGE_PROFILE_CONTAINER || "profile-photos";

// Upload profile photo
export const uploadProfilePhotoToBlob = async (file) => {

    const containerClient =
        blobServiceClient.getContainerClient(containerName);

    await containerClient.createIfNotExists();

    const extension = path.extname(file.originalname).toLowerCase();

    // Generate unique filename
    const blobName = `${randomUUID()}${extension}`;

    const blockBlobClient =
        containerClient.getBlockBlobClient(blobName);

    await blockBlobClient.uploadData(file.buffer, {
        blobHTTPHeaders: {
            blobContentType: file.mimetype
        }
    });

    // Return the same filename for PostgreSQL
    return {
        blobName
    };
};

// Generate temporary read-only SAS URL when required
export const generateProfilePhotoReadUrl = (blobName) => {

    if (!blobName) return null;

    const startsOn = new Date(Date.now() - 5 * 60 * 1000);
    const expiresOn = new Date(Date.now() + 60 * 60 * 1000);

    const sasToken = generateBlobSASQueryParameters(
        {
            containerName,
            blobName,
            permissions: BlobSASPermissions.parse("r"),
            startsOn,
            expiresOn
        },
        credential
    ).toString();

    const blobClient = blobServiceClient
        .getContainerClient(containerName)
        .getBlockBlobClient(blobName);

    return `${blobClient.url}?${sasToken}`;
};
