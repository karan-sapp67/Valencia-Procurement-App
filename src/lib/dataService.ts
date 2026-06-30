import { useEffect, useMemo, useState } from "react";
import { addDoc, collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";
import { db, storage } from "./firebase";
import { makeId } from "./utils";
import { safeDepartment } from "./projectHeads";
import { useAppStore } from "../store/appStore";
import type { CommentThread, DocumentAsset, DocumentCategory, PurchaseComparison, SavedVendor, UserProfile } from "../types";

function cleanForFirestore<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function sortByUpdatedAt<T extends { updatedAt?: string; createdAt?: string }>(items: T[]) {
  return [...items].sort((a, b) =>
    new Date(b.updatedAt ?? b.createdAt ?? 0).getTime() - new Date(a.updatedAt ?? a.createdAt ?? 0).getTime(),
  );
}

function sortByCreatedAt<T extends { createdAt?: string }>(items: T[]) {
  return [...items].sort((a, b) => new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime());
}

function normalizeComparison(comparison: PurchaseComparison): PurchaseComparison {
  return {
    ...comparison,
    department: safeDepartment(comparison.department),
  };
}

function normalizeVendorKey(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function savedVendorDocumentId(vendor: Pick<SavedVendor, "vendorName" | "gstNumber">) {
  const nameKey = normalizeVendorKey(vendor.vendorName);
  const gstKey = normalizeVendorKey(vendor.gstNumber);
  if (nameKey && gstKey) return `vendor-${nameKey}-${gstKey}`;
  if (gstKey) return `vendor-gst-${gstKey}`;
  return `vendor-name-${nameKey || makeId("savedVendor")}`;
}

export function savedVendorIdentityMatches(
  vendor: Pick<SavedVendor, "vendorName" | "gstNumber">,
  candidate: Pick<SavedVendor, "vendorName" | "gstNumber">,
) {
  const vendorGst = normalizeVendorKey(vendor.gstNumber);
  const candidateGst = normalizeVendorKey(candidate.gstNumber);
  const vendorName = normalizeVendorKey(vendor.vendorName);
  const candidateName = normalizeVendorKey(candidate.vendorName);

  if (vendorGst && candidateGst && vendorName && candidateName) {
    return vendorGst === candidateGst && vendorName === candidateName;
  }
  if (vendorGst && candidateGst) return vendorGst === candidateGst;
  if (vendorName && candidateName) return vendorName === candidateName;
  return false;
}

function findMatchingSavedVendor(vendor: Pick<SavedVendor, "vendorName" | "gstNumber">, vendors: SavedVendor[]) {
  return vendors.find((item) => savedVendorIdentityMatches(vendor, item));
}

export function useComparisons(profile: UserProfile | null, isDemo: boolean) {
  const storeComparisons = useAppStore((state) => state.comparisons);
  const setComparisons = useAppStore((state) => state.setComparisons);
  const clearWorkspaceData = useAppStore((state) => state.clearWorkspaceData);
  const [loading, setLoading] = useState(!isDemo);

  useEffect(() => {
    setLoading(!isDemo && Boolean(profile));

    if (!profile || isDemo) {
      if (!profile) {
        clearWorkspaceData();
      }
      setLoading(false);
      return;
    }

    setComparisons([]);
    const constraints = profile.role === "employee" ? [where("createdBy", "==", profile.uid)] : [];
    const unsubscribe = onSnapshot(
      query(collection(db, "comparisons"), ...constraints),
      (snapshot) => {
        setComparisons(sortByUpdatedAt(snapshot.docs.map((item) => normalizeComparison(item.data() as PurchaseComparison))));
        setLoading(false);
      },
      (error) => {
        console.error(error);
        setLoading(false);
      },
    );

    return unsubscribe;
  }, [clearWorkspaceData, isDemo, profile, setComparisons]);

  const scopedComparisons = useMemo(() => {
    if (!profile || profile.role !== "employee") return storeComparisons;
    return storeComparisons.filter((comparison) => comparison.createdBy === profile.uid);
  }, [profile, storeComparisons]);

  return { comparisons: scopedComparisons, loading };
}

export function useComparison(comparisonId: string | undefined, profile: UserProfile | null, isDemo: boolean) {
  const { comparisons, loading } = useComparisons(profile, isDemo);
  const comparison = useMemo(() => {
    if (!comparisonId) return undefined;
    return comparisons.find((item) => item.id === comparisonId);
  }, [comparisonId, comparisons]);

  return { comparison, loading };
}

export async function saveComparison(comparison: PurchaseComparison, isDemo: boolean) {
  const normalizedComparison = normalizeComparison(comparison);
  useAppStore.getState().upsertComparison(normalizedComparison);
  if (!isDemo) {
    await setDoc(
      doc(db, "comparisons", normalizedComparison.id),
      { ...cleanForFirestore(normalizedComparison), updatedAtServer: serverTimestamp() },
      { merge: true },
    );
  }
}

export async function deleteComparison(comparisonId: string, isDemo: boolean) {
  useAppStore.getState().removeComparison(comparisonId);
  if (!isDemo) {
    await deleteDoc(doc(db, "comparisons", comparisonId));
  }
}

export function useSavedVendors(profile: UserProfile | null, isDemo: boolean) {
  const storeVendors = useAppStore((state) => state.savedVendors);
  const setStoreVendors = useAppStore((state) => state.setSavedVendors);
  const [loading, setLoading] = useState(!isDemo);
  const vendors = useMemo(
    () => profile ? storeVendors.filter((vendor) => !(vendor as SavedVendor & { archived?: boolean }).archived) : [],
    [profile, storeVendors],
  );

  useEffect(() => {
    if (!profile) {
      setLoading(false);
      return;
    }

    if (isDemo) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubscribe = onSnapshot(
      query(collection(db, "vendors")),
      (snapshot) => {
        const next = snapshot.docs
          .map((item) => item.data() as SavedVendor & { archived?: boolean })
          .filter((vendor) => !vendor.archived)
          .sort((a, b) => a.vendorName.localeCompare(b.vendorName));
        setStoreVendors(next);
        setLoading(false);
      },
      (error) => {
        console.error(error);
        setLoading(false);
      },
    );

    return unsubscribe;
  }, [isDemo, profile, setStoreVendors]);

  return { vendors, loading };
}

export async function saveSavedVendor(vendor: SavedVendor, isDemo: boolean) {
  const matchingVendor = findMatchingSavedVendor(vendor, useAppStore.getState().savedVendors);
  const nextVendor: SavedVendor = {
    ...vendor,
    id: vendor.id || matchingVendor?.id || savedVendorDocumentId(vendor),
    createdBy: matchingVendor?.createdBy ?? vendor.createdBy,
    createdByName: matchingVendor?.createdByName ?? vendor.createdByName,
    createdAt: matchingVendor?.createdAt ?? vendor.createdAt,
  };
  if (isDemo) {
    useAppStore.getState().upsertSavedVendor(nextVendor);
    return;
  }

  await setDoc(
    doc(db, "vendors", nextVendor.id),
    {
      ...cleanForFirestore(nextVendor),
      updatedAtServer: serverTimestamp(),
    },
    { merge: true },
  );
  useAppStore.getState().upsertSavedVendor(nextVendor);
}

export async function deleteSavedVendor(vendorId: string, isDemo: boolean) {
  useAppStore.getState().removeSavedVendor(vendorId);
  if (isDemo) return;
  // Soft-remove from cache only; rules forbid client deletes. Mark as archived.
  await setDoc(
    doc(db, "vendors", vendorId),
    { archived: true, updatedAtServer: serverTimestamp() },
    { merge: true },
  );
}

export function useComments(comparisonId: string | undefined, isDemo: boolean) {
  const storeComments = useAppStore((state) => state.comments);
  const [comments, setComments] = useState<CommentThread[]>([]);
  const [loading, setLoading] = useState(!isDemo);

  useEffect(() => {
    if (!comparisonId) return;
    if (isDemo) {
      setComments(storeComments.filter((comment) => comment.comparisonId === comparisonId));
      setLoading(false);
      return;
    }

    const unsubscribe = onSnapshot(
      query(collection(db, "comments"), where("comparisonId", "==", comparisonId)),
      (snapshot) => {
        setComments(sortByCreatedAt(snapshot.docs.map((item) => item.data() as CommentThread)));
        setLoading(false);
      },
      (error) => {
        console.error(error);
        setLoading(false);
      },
    );

    return unsubscribe;
  }, [comparisonId, isDemo, storeComments]);

  return { comments, loading };
}

export async function addComment(comment: CommentThread, isDemo: boolean) {
  useAppStore.getState().addComment(comment);
  if (!isDemo) {
    await addDoc(collection(db, "comments"), { ...cleanForFirestore(comment), createdAtServer: serverTimestamp() });
  }
}

export async function uploadDocument(
  file: File,
  category: DocumentCategory,
  profile: UserProfile,
  isDemo: boolean,
  comparisonId?: string,
  vendorId?: string,
  onProgress?: (progress: number) => void,
): Promise<DocumentAsset> {
  const id = makeId("doc");
  if (isDemo) {
    onProgress?.(100);
    return {
      id,
      comparisonId,
      vendorId,
      name: file.name,
      category,
      contentType: file.type || "application/octet-stream",
      size: file.size,
      url: URL.createObjectURL(file),
      uploadedBy: profile.uid,
      uploadedByName: profile.displayName,
      uploadedByRole: profile.role,
      uploadedAt: new Date().toISOString(),
    };
  }

  const storagePath = `users/${profile.uid}/documents/${comparisonId ?? "library"}/${vendorId ?? "general"}/${id}-${file.name}`;
  const uploadTask = uploadBytesResumable(ref(storage, storagePath), file, {
    contentType: file.type,
    customMetadata: {
      category,
      uploadedBy: profile.uid,
      uploadedByName: profile.displayName,
      comparisonId: comparisonId ?? "",
      vendorId: vendorId ?? "",
    },
  });

  return new Promise((resolve, reject) => {
    uploadTask.on(
      "state_changed",
      (snapshot) => {
        onProgress?.(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
      },
      reject,
      async () => {
        try {
          const url = await getDownloadURL(uploadTask.snapshot.ref);
          const asset: DocumentAsset = {
            id,
            comparisonId,
            vendorId,
            name: file.name,
            category,
            contentType: file.type || "application/octet-stream",
            size: file.size,
            url,
            storagePath,
            uploadedBy: profile.uid,
            uploadedByName: profile.displayName,
            uploadedByRole: profile.role,
            uploadedAt: new Date().toISOString(),
          };
          try {
            await setDoc(doc(db, "documents", id), { ...asset, uploadedAtServer: serverTimestamp() });
          } catch (metadataError) {
            console.warn("Document metadata could not be saved, but the upload completed.", metadataError);
          }
          resolve(asset);
        } catch (error) {
          reject(error);
        }
      },
    );
  });
}
