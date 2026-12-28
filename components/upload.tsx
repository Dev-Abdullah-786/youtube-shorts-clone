"use client";

import { upload } from "@imagekit/next";
import { useRef, useState } from "react";
import { Progress } from "./ui/progress";

const publicKey = process.env.NEXT_PUBLIC_PUBLIC_KEY;

type UploadProps = {
  setVideoUrl: (url: string) => void;
};

type AuthResponse = {
  signature: string;
  expire: number;
  token: string;
};

export default function Upload({ setVideoUrl }: UploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const authenticator = async (): Promise<AuthResponse> => {
    try {
      const response = await fetch("/api/auth");

      if (!response.ok) {
        const errorText = await response.text();

        throw new Error(
          `Request failed with status ${response.status}: ${errorText}`,
        );
      }

      return await response.json();
    } catch (error: unknown) {
      if (error instanceof Error) {
        throw new Error(`Authentication request failed: ${error.message}`);
      }

      throw error;
    }
  };

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setError(null);
    setUploadProgress(null);

    // Validate file size (20 MB)
    if (file.size >= 20 * 1024 * 1024) {
      setError("File size must be less than 20 MB.");
      event.target.value = "";
      return;
    }

    if (!file.type.startsWith("video/")) {
      setError("Please select a valid video file.");
      event.target.value = "";
      return;
    }

    if (!publicKey) {
      setError("ImageKit public key is missing.");
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);

    try {
      const { signature, expire, token } = await authenticator();

      const response = await upload({
        file,
        fileName: file.name,
        folder: "/sample-folder",
        useUniqueFileName: true,
        publicKey,
        signature,
        expire,
        token,

        onProgress: (event) => {
          if (event.total > 0) {
            const progress = Math.round((event.loaded / event.total) * 100);

            setUploadProgress(progress);
          }
        },
      });

      console.log("Success", response);

      if (!response.url) {
        throw new Error("ImageKit upload succeeded, but no URL was returned.");
      }

      setVideoUrl(response.url);
      setUploadProgress(100);
      setError(null);
    } catch (err: unknown) {
      console.error("Upload error", err);

      setError(err instanceof Error ? err.message : "Video upload failed.");

      setUploadProgress(null);
    } finally {
      setIsUploading(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  return (
    <div>
      <p>Upload File</p>

      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        disabled={isUploading}
        onChange={handleUpload}
        className="mt-1 block w-full text-sm text-gray-900 file:mr-4 file:px-4 file:py-2 file:rounded-md"
      />

      {/* Show progress bar only when uploading */}
      {uploadProgress !== null && (
        <div className="mt-4">
          <Progress value={uploadProgress} className="h-2" />
        </div>
      )}

      {/* Show error message if upload fails */}
      {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
    </div>
  );
}
