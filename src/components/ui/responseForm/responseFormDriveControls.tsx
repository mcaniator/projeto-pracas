"use client";

import CButton from "@/components/ui/cButton";
import { getGoogleDriveFolderReference } from "@/lib/googleDrive/attachmentFolders";
import { prepareGoogleDriveAuthorization } from "@/lib/googleDrive/picker";
import useGoogleDrivePicker from "@/lib/hooks/useGoogleDrivePicker";
import {
  type FormValues,
  isAttachmentResponseValue,
} from "@/lib/types/formSubmission/responseFormTypes";
import { IconExternalLink, IconUpload } from "@tabler/icons-react";
import { useEffect } from "react";
import { type Control, useWatch } from "react-hook-form";

const getDriveFolder = (link: string | null) => {
  if (!link) return null;
  try {
    const url = new URL(link.trim());
    const folder = getGoogleDriveFolderReference(url);
    return folder ? { url: url.href, folder } : null;
  } catch {
    return null;
  }
};

const ResponseFormDriveControls = ({
  control,
  questionId,
  readOnly,
}: {
  control: Control<FormValues>;
  questionId: number;
  readOnly: boolean;
}) => {
  const value = useWatch({ control, name: String(questionId), exact: true });
  const driveFolder = getDriveFolder(
    isAttachmentResponseValue(value) ? value.storageLink : null,
  );
  const canUpload = !readOnly && driveFolder !== null;
  const [openPicker, loading] = useGoogleDrivePicker();
  useEffect(() => {
    if (canUpload) {
      void prepareGoogleDriveAuthorization().catch(() => undefined);
    }
  }, [canUpload]);

  return (
    <>
      <CButton
        square
        type="button"
        aria-label="Enviar arquivos ao Google Drive"
        tooltip="Enviar arquivos ao Google Drive"
        disabled={!canUpload}
        loading={loading}
        onClick={() => {
          if (canUpload && driveFolder && !loading) {
            void openPicker({
              enableUploadView: true,
              enableMultiSelect: true,
              uploadViewParent: driveFolder.folder,
            });
          }
        }}
      >
        <IconUpload />
      </CButton>
      <CButton
        square
        type="button"
        aria-label="Abrir pasta no Drive"
        tooltip="Abrir pasta no Drive"
        disabled={!driveFolder}
        onClick={() => {
          if (driveFolder) {
            window.open(driveFolder.url, "_blank", "noopener,noreferrer");
          }
        }}
      >
        <IconExternalLink />
      </CButton>
    </>
  );
};

export default ResponseFormDriveControls;
