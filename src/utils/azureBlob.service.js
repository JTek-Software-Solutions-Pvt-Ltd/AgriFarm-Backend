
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

// Separate containers
const profileContainerName =
    process.env.AZURE_STORAGE_PROFILE_CONTAINER || "profile-photos";

const cropContainerName =
    process.env.AZURE_STORAGE_CROP_CONTAINER || "crop-images";


// =====================================================
// 1. UPLOAD PROFILE PHOTO
// =====================================================

export const uploadProfilePhotoToBlob = async (file) => {

    const containerClient =
        blobServiceClient.getContainerClient(profileContainerName);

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
        blobName
    };
};


// =====================================================
// 2. GENERATE PROFILE PHOTO READ SAS URL
// =====================================================

export const generateProfilePhotoReadUrl = (blobName) => {

    if (!blobName) return null;

    const startsOn = new Date(Date.now() - 5 * 60 * 1000);
    const expiresOn = new Date(Date.now() + 60 * 60 * 1000);

    const sasToken = generateBlobSASQueryParameters(
        {
            containerName: profileContainerName,
            blobName,
            permissions: BlobSASPermissions.parse("r"),
            startsOn,
            expiresOn
        },
        credential
    ).toString();

    const blobClient = blobServiceClient
        .getContainerClient(profileContainerName)
        .getBlockBlobClient(blobName);

    return `${blobClient.url}?${sasToken}`;
};


// =====================================================
// 3. UPLOAD CROP IMAGE
// =====================================================

export const uploadCropImageToBlob = async (file) => {

    const containerClient =
        blobServiceClient.getContainerClient(cropContainerName);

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
        blobName
    };
};


// =====================================================
// 4. GENERATE CROP IMAGE READ SAS URL
// =====================================================

export const generateCropImageReadUrl = (blobName) => {

    if (!blobName) return null;

    const startsOn = new Date(Date.now() - 5 * 60 * 1000);
    const expiresOn = new Date(Date.now() + 60 * 60 * 1000);

    const sasToken = generateBlobSASQueryParameters(
        {
            containerName: cropContainerName,
            blobName,
            permissions: BlobSASPermissions.parse("r"),
            startsOn,
            expiresOn
        },
        credential
    ).toString();

    const blobClient = blobServiceClient
        .getContainerClient(cropContainerName)
        .getBlockBlobClient(blobName);

    return `${blobClient.url}?${sasToken}`;
};
