
import {
    BlobServiceClient,
    StorageSharedKeyCredential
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

export const uploadProfilePhotoToBlob = async (file) => {
    const containerName =
        process.env.AZURE_STORAGE_PROFILE_CONTAINER || "profile-photos";

    const containerClient =
        blobServiceClient.getContainerClient(containerName);

    // Create the container if it does not exist.
    // It remains private by default.
    await containerClient.createIfNotExists();

    const extension = path.extname(file.originalname).toLowerCase();

    const blobName = `${randomUUID()}${extension}`;

    const blockBlobClient =
        containerClient.getBlockBlobClient(blobName);

    await blockBlobClient.uploadData(file.buffer, {
        blobHTTPHeaders: {
            blobContentType: file.mimetype
        }
    });

    return {
        blobName,
        photoUrl: blockBlobClient.url
    };
};
