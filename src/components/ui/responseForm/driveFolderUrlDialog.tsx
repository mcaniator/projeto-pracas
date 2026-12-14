import { useUserContext } from "@/components/context/UserContext";
import { useLoadingOverlay } from "@/components/context/loadingContext";
import CRadioGroup from "@/components/ui/cRadioGroup";
import CTextField from "@/components/ui/cTextField";
import CDialog from "@/components/ui/dialog/cDialog";
import {
  type AttachmentFolderQuestion,
  GoogleDriveAccessError,
  getGoogleDriveFolderReference,
  prepareFormDriveFolder,
} from "@/lib/googleDrive/attachmentFolders";
import { prepareGoogleDriveAuthorization } from "@/lib/googleDrive/picker";
import { useAppSnackbar } from "@/lib/hooks/useAppSnackbar";
import { IconCheck, IconExternalLink } from "@tabler/icons-react";
import { useEffect, useState } from "react";

const folderOptions = [
  { value: "create", label: "Criar pasta" },
  { value: "existing", label: "Utilizar pasta existente" },
  { value: "link", label: "Link" },
] as const;

type FolderOption = (typeof folderOptions)[number]["value"];

const getWebUrl = (input: string | null) => {
  if (!input) return null;
  try {
    const url = new URL(input.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
};

const DriveFolderUrlDialog = ({
  open,
  driveFolderUrl,
  isFilling,
  attachmentScope,
  attachmentQuestions,
  hasAttachmentFolderLink,
  onClose,
  onSaveFolder,
  onApplyAttachmentLinks,
}: {
  open: boolean;
  driveFolderUrl: string | null;
  isFilling: boolean;
  attachmentScope: string;
  attachmentQuestions: AttachmentFolderQuestion[];
  hasAttachmentFolderLink: (questionId: number) => boolean;
  onClose: () => void;
  onSaveFolder: (url: string | null) => string | void | Promise<string | void>;
  onApplyAttachmentLinks: (links: Record<number, string>) => void;
}) => {
  const [option, setOption] = useState<FolderOption>("link");
  const [folderName, setFolderName] = useState("");
  const [url, setUrl] = useState<string | null>(driveFolderUrl);
  const [isSaving, setIsSaving] = useState(false);
  const [showReplaceLinksDialog, setShowReplaceLinksDialog] = useState(false);
  const { enqueueSnackbar } = useAppSnackbar();
  const { setLoadingOverlay } = useLoadingOverlay();
  const { user } = useUserContext();

  useEffect(() => {
    setUrl(driveFolderUrl);
    setOption("link");
    setFolderName("");
    setShowReplaceLinksDialog(false);
  }, [open, driveFolderUrl]);

  useEffect(() => {
    if (open && isFilling) {
      // Load before the user confirms so the OAuth popup can open from that click.
      void prepareGoogleDriveAuthorization().catch(() => undefined);
    }
  }, [open, isFilling]);

  const isLinkReadOnly = !isFilling || isSaving;
  const parsedUrl = getWebUrl(url);
  const folder = parsedUrl ? getGoogleDriveFolderReference(parsedUrl) : null;

  const confirm = async (replaceLinks?: boolean) => {
    if (isSaving || !isFilling) return;
    const link = url?.trim() || null;
    if (option === "create" && !folderName.trim()) return;
    if (option === "link" && link && !parsedUrl) {
      enqueueSnackbar("Informe um link válido.", { variant: "error" });
      return;
    }
    const source =
      option === "create" ? { type: "create" as const, name: folderName.trim() }
      : option === "existing" ? { type: "existing" as const }
      : folder && link && attachmentQuestions.length > 0 ?
        { type: "link" as const, url: link, parent: folder }
      : null;

    const questionsWithoutLink = attachmentQuestions.filter(
      ({ questionId }) => !hasAttachmentFolderLink(questionId),
    );
    if (
      source &&
      replaceLinks === undefined &&
      questionsWithoutLink.length < attachmentQuestions.length
    ) {
      setShowReplaceLinksDialog(true);
      return;
    }

    setIsSaving(true);
    let isOverlayVisible = false;
    try {
      const questions =
        replaceLinks === false ? questionsWithoutLink : attachmentQuestions;
      if (!source || (source.type === "link" && questions.length === 0)) {
        await onSaveFolder(link);
        onClose();
        return;
      }

      let savedFolder = false;
      const links = await prepareFormDriveFolder({
        source,
        userId: user.id,
        attachmentScope,
        questions,
        onFolderReady: async (folderUrl) => {
          setOption("link");
          setUrl(folderUrl);
          const savedScope = await onSaveFolder(folderUrl);
          savedFolder = true;
          return savedScope;
        },
        onPreparingSubfolders: () => {
          isOverlayVisible = true;
          setLoadingOverlay({
            show: true,
            message: "Preparando subpastas no Google Drive...",
          });
        },
      }).catch((error: unknown) => {
        if (
          !savedFolder &&
          source.type === "link" &&
          error instanceof GoogleDriveAccessError
        ) {
          return null;
        }
        throw error;
      });
      if (links) {
        onApplyAttachmentLinks(links);
        if (Object.keys(links).length > 0) {
          enqueueSnackbar(
            "Subpastas das questões de anexo prontas no Google Drive.",
            { variant: "success" },
          );
        }
      } else if (source.type === "link" && !savedFolder) {
        await onSaveFolder(source.url);
        enqueueSnackbar(
          "Link salvo. O acesso ao Google Drive para criar as subpastas precisa ser autorizado.",
          { variant: "info" },
        );
      } else if (savedFolder) {
        enqueueSnackbar(
          "Link da pasta salvo. Confirme novamente para concluir as subpastas.",
          { variant: "info" },
        );
        return;
      } else {
        return;
      }
      onClose();
    } catch (error) {
      enqueueSnackbar(
        error instanceof Error ?
          error.message
        : "Erro ao preparar as subpastas do Google Drive.",
        { variant: "error" },
      );
    } finally {
      if (isOverlayVisible) setLoadingOverlay({ show: false });
      setIsSaving(false);
    }
  };

  return (
    <CDialog
      title="Google Drive"
      subtitle="Pasta para os arquivos deste preenchimento"
      open={open}
      onClose={() => {
        if (!isSaving) onClose();
      }}
      confirmChildren={
        !isFilling ? undefined
        : option === "create" ?
          "Escolher pasta pai"
        : option === "existing" ?
          "Selecionar pasta"
        : <IconCheck />
      }
      confirmLoading={isSaving}
      disableConfirmButton={option === "create" && !folderName.trim()}
      disableEnforceFocus={isSaving}
      cancelChildren={
        option === "link" && parsedUrl ? <IconExternalLink /> : undefined
      }
      onCancel={() => {
        if (parsedUrl)
          window.open(parsedUrl.href, "_blank", "noopener,noreferrer");
      }}
      onConfirm={() => void confirm()}
    >
      <div className="flex flex-col gap-2">
        {isFilling && (
          <CRadioGroup
            label="Como deseja definir a pasta?"
            options={[...folderOptions]}
            value={option}
            readOnly={isSaving}
            getOptionLabel={(item) => item.label}
            getOptionValue={(item) => item.value}
            onChange={(value) => {
              if (value) setOption(value);
            }}
          />
        )}
        {option === "create" && isFilling && (
          <CTextField
            label="Nome da pasta"
            value={folderName}
            readOnly={isSaving}
            onChange={(event) => setFolderName(event.target.value)}
            helperText="Escolha no Google Drive onde a nova pasta será criada."
          />
        )}
        {option === "link" && (
          <CTextField
            label="Link"
            clearable
            value={url}
            readOnly={isLinkReadOnly}
            slotProps={{ htmlInput: { readOnly: isLinkReadOnly } }}
            onChange={(e) => setUrl(e.target.value || null)}
          />
        )}
        {isFilling &&
          attachmentQuestions.length > 0 &&
          (option !== "link" || folder) && (
            <p className="text-sm text-gray-600">
              As questões de anexo sem link receberão subpastas.
            </p>
          )}
      </div>
      <CDialog
        title="Substituir links dos anexos?"
        open={open && showReplaceLinksDialog && isFilling}
        onClose={() => setShowReplaceLinksDialog(false)}
        cancelChildren="Não"
        onCancel={() => {
          setShowReplaceLinksDialog(false);
          void confirm(false);
        }}
        confirmChildren="Sim"
        confirmColor="warning"
        onConfirm={() => {
          setShowReplaceLinksDialog(false);
          void confirm(true);
        }}
      >
        <p>
          Escolha Não para manter os links já preenchidos e criar subpastas
          apenas para as questões sem link. Escolha Sim para usar subpastas da
          pasta escolhida em todas as questões de anexo.
        </p>
      </CDialog>
    </CDialog>
  );
};

export default DriveFolderUrlDialog;
