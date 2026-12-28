import { UserContext } from "@/components/context/UserContext";
import {
  GoogleDriveAccessError,
  type GoogleDriveFolderReference,
  getWritableDriveFolder,
} from "@/lib/googleDrive/attachmentFolders";
import {
  clearGoogleDriveUploadAuthorization,
  createGoogleDrivePickerBuilder,
  getGoogleDriveUploadAccessToken,
  requestGoogleDriveAccessToken,
} from "@/lib/googleDrive/picker";
import { useAppSnackbar } from "@/lib/hooks/useAppSnackbar";
import { useContext, useState } from "react";

type OpenGoogleDrivePickerParams = {
  enableUploadView?: boolean;
  enableMultiSelect?: boolean;
  uploadViewParent?: GoogleDriveFolderReference;
  pickerCallback?: (result: google.picker.ResponseObject) => void;
};

const useGoogleDrivePicker = () => {
  const { enqueueSnackbar } = useAppSnackbar();
  const userId = useContext(UserContext)?.user.id;
  const [loadingPicker, setLoadingPicker] = useState(false);

  const createPicker = async ({
    enableUploadView,
    enableMultiSelect,
    uploadViewParent,
    pickerCallback,
  }: OpenGoogleDrivePickerParams) => {
    setLoadingPicker(true);
    let accessToken: string | null = null;
    try {
      accessToken =
        enableUploadView ?
          await getGoogleDriveUploadAccessToken(userId)
        : await requestGoogleDriveAccessToken();
      if (!accessToken) return;
      if (enableUploadView && uploadViewParent) {
        const destination = await getWritableDriveFolder(
          accessToken,
          uploadViewParent,
        );
        if (!destination) {
          clearGoogleDriveUploadAuthorization(accessToken);
          return;
        }
      }

      const picker = await createGoogleDrivePickerBuilder(accessToken);

      picker.setCallback((response) => {
        if (response.action === "error") {
          enqueueSnackbar("O Google Drive não conseguiu concluir o envio.", {
            variant: "error",
          });
        } else if (enableUploadView && response.action === "picked") {
          enqueueSnackbar("Envio concluído no Google Drive.", {
            variant: "success",
          });
        }
        pickerCallback?.(response);
      });
      if (enableUploadView) {
        const uploadView = new google.picker.DocsUploadView();
        if (uploadViewParent) uploadView.setParent(uploadViewParent.id);
        picker.addView(uploadView);
      }
      if (enableMultiSelect) {
        picker.enableFeature(google.picker.Feature.MULTISELECT_ENABLED);
      }
      picker.build().setVisible(true);
    } catch (error) {
      if (
        enableUploadView &&
        accessToken &&
        error instanceof GoogleDriveAccessError
      ) {
        clearGoogleDriveUploadAuthorization(accessToken);
      }
      enqueueSnackbar(
        error instanceof Error ?
          error.message
        : "Erro ao abrir o Google Drive.",
        { variant: "error" },
      );
    } finally {
      setLoadingPicker(false);
    }
  };

  return [createPicker, loadingPicker] as const;
};

export default useGoogleDrivePicker;
