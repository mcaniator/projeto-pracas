"use client";

import QuestionDeletionDialog from "@/components/form/questionManager/questionDeletionDialog";
import QuestionUses from "@/components/form/questionManager/questionUses";
import CLinearProgress from "@/components/ui/CLinearProgress";
import { useAppSnackbar } from "@/lib/hooks/useAppSnackbar";
import {
  useFetchQuestionUses,
  useQuestionSubmit,
  useQuestionUpdate,
} from "@/lib/serverFunctions/apiCalls/question";
import { FetchquestionUsesResponse } from "@/lib/serverFunctions/queries/question";
import CButton from "@components/ui/cButton";
import CDialog from "@components/ui/dialog/cDialog";
import type {
  OptionForQuestionPicker,
  QuestionPickerQuestionToEdit,
} from "@customTypes/forms/formCreation";
import { Step, StepLabel, Stepper } from "@mui/material";
import type {
  FormUse,
  OptionTypes,
  QuestionGeometryTypes,
  QuestionResponseCharacterTypes,
  QuestionTypes,
} from "@prisma/client";
import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconCheck,
  IconTrash,
} from "@tabler/icons-react";
import {
  type FormEventHandler,
  type ReactNode,
  useEffect,
  useState,
} from "react";

import QuestionCreationFormStep from "./questionCreationFormStep";
import QuestionCreationPreviewStep from "./questionCreationPreviewStep";
import type {
  QuestionCreationDraft,
  ScaleOptionMode,
} from "./questionCreationTypes";

const steps = ["Configuração", "Prévia"];

const QuestionCreation = ({
  formUse,
  categoryId,
  categoryName,
  subcategoryId,
  subcategoryName,
  categoryAllowsGeometryAssociation,
  subcategoryAllowsGeometryAssociation,
  open,
  onClose,
  fetchCategoriesAfterCreation,
  question,
}: {
  formUse: FormUse;
  categoryId: number | undefined;
  categoryName: string | undefined;
  subcategoryId: number | undefined;
  subcategoryName: string | undefined;
  categoryAllowsGeometryAssociation?: boolean;
  subcategoryAllowsGeometryAssociation?: boolean;
  open: boolean;
  onClose: () => void;
  fetchCategoriesAfterCreation: () => void;
  question?: QuestionPickerQuestionToEdit | null;
}) => {
  const isEditing = !!question;
  const activeCategoryId = question?.categoryId ?? categoryId;
  const activeCategoryName = question?.categoryName ?? categoryName;
  const activeSubcategoryId = question?.subcategoryId ?? subcategoryId;
  const activeSubcategoryName = question?.subcategoryName ?? subcategoryName;
  const { enqueueSnackbar } = useAppSnackbar();
  const [pageState, setPageState] = useState<"FORM" | "SUCCESS">("FORM");
  const [reloadOnClose, setReloadOnClose] = useState(false);
  const [title, setTitle] = useState<string | null>(null);
  const [notes, setNotes] = useState<string | null>(null);
  const [type, setType] = useState("");
  const [characterType, setCharacterType] =
    useState<QuestionResponseCharacterTypes | null>(null);
  const [hasAssociatedGeometry, setHasAssociatedGeometry] =
    useState<boolean>(false);
  const [geometryTypes, setGeometryTypes] = useState<string[]>([]);
  const [currentOption, setCurrentOption] = useState("");
  const [addedOptions, setAddedOptions] =
    useState<Omit<OptionForQuestionPicker, "id">[]>();
  const [selectionType, setSelectionType] = useState<string | null>(null);
  const [minumumOptionsError, setMinimumOptionsError] = useState(false);
  const [questionTemplate, setQuestionTemplate] = useState<string | null>(null);
  const [selectedIconKey, setSelectedIconKey] = useState<string | null>(null);
  const [isPublic, setIsPublic] = useState(
    formUse === "ASSESSMENT" || formUse === "LOCATION",
  );
  const [allowResponseImages, setAllowResponseImages] =
    useState<boolean>(false);
  const [minValue, setMinValue] = useState<number | null>(null);
  const [maxValue, setMaxValue] = useState<number | null>(null);
  const [scaleOptionMode, setScaleOptionMode] =
    useState<ScaleOptionMode>("MANUAL");
  const [scaleStep, setScaleStep] = useState<number | null>(null);
  const [step, setStep] = useState(1);
  const [pendingFormData, setPendingFormData] = useState<FormData | null>(null);
  const [previewDraft, setPreviewDraft] =
    useState<QuestionCreationDraft | null>(null);
  const [questionUses, setQuestionUses] =
    useState<FetchquestionUsesResponse | null>(null);
  const [openDeleteQuestionDialog, setOpenDeleteQuestionDialog] =
    useState(false);

  const [fetchQuestionUses, isFetchingQuestionUses] = useFetchQuestionUses({
    callbacks: {
      onSuccess: (response) => {
        setQuestionUses(response.data ?? null);
      },
    },
  });

  const [createQuestion, isCreatePending] = useQuestionSubmit({
    callbacks: {
      onSuccess: () => {
        setReloadOnClose(true);
        setPageState("SUCCESS");
      },
      onError: () => {
        setPageState("FORM");
      },
    },
  });
  const [updateQuestion, isUpdatePending] = useQuestionUpdate({
    callbacks: {
      onSuccess: () => {
        fetchCategoriesAfterCreation();
        resetModal();
        onClose();
      },
      onError: () => {
        setPageState("FORM");
      },
    },
  });
  const isPending = isCreatePending || isUpdatePending;

  const handleQuestionTemplate = (template: string) => {
    switch (template) {
      case "YES_NO":
        setAddedOptions([
          {
            text: "Sim",
            isOverridable: false,
          },
          {
            text: "Não",
            isOverridable: false,
          },
        ]);
        break;
      case "QUALITY_SCALE":
        setAddedOptions([
          {
            text: "Péssimo",
            isOverridable: false,
          },
          {
            text: "Ruim",
            isOverridable: false,
          },
          {
            text: "Bom",
            isOverridable: false,
          },
          {
            text: "Ótimo",
            isOverridable: false,
          },
        ]);
        break;
      case "WEEKDAY":
        setAddedOptions([
          {
            text: "Domingo",
            isOverridable: false,
          },
          {
            text: "Segunda-feira",
            isOverridable: false,
          },
          {
            text: "Terça-feira",
            isOverridable: false,
          },
          {
            text: "Quarta-feira",
            isOverridable: false,
          },
          {
            text: "Quinta-feira",
            isOverridable: false,
          },
          {
            text: "Sexta-feira",
            isOverridable: false,
          },
          {
            text: "Sábado",
            isOverridable: false,
          },
        ]);
        break;
      default:
        setAddedOptions([]);
        break;
    }
    setQuestionTemplate(template);
  };

  const resetModal = () => {
    setType("");
    setCharacterType(null);
    setSelectionType(null);
    setCurrentOption("");
    setAllowResponseImages(false);
    setHasAssociatedGeometry(false);
    setAddedOptions(undefined);
    setQuestionTemplate(null);
    setGeometryTypes([]);
    setSelectedIconKey(null);
    setPageState("FORM");
    setMinValue(null);
    setMaxValue(null);
    setScaleOptionMode("MANUAL");
    setScaleStep(null);
    setIsPublic(formUse === "ASSESSMENT");
    setTitle(null);
    setNotes(null);
    setStep(1);
    setPendingFormData(null);
    setPreviewDraft(null);
    setQuestionUses(null);
  };
  const handleRemoveOption = (option: string) => {
    setAddedOptions((prev) => prev?.filter((p) => p.text !== option));
  };

  const handleClose = () => {
    if (reloadOnClose) {
      fetchCategoriesAfterCreation();
    }
    resetModal();
    onClose();
  };

  useEffect(() => {
    if (isEditing) {
      return;
    }
    setAddedOptions(undefined);
  }, [isEditing]);

  useEffect(() => {
    if (!open || !question) {
      return;
    }
    void fetchQuestionUses({
      params: { questionId: question.id },
    });
    setType(question.questionType);
    setCharacterType(question.characterType);
    setSelectionType(question.optionType);
    setCurrentOption("");
    setHasAssociatedGeometry(question.geometryTypes.length > 0);
    setAddedOptions(
      question.options.map((option) => ({
        text: option.text,
        isOverridable: option.isOverridable,
      })),
    );
    setQuestionTemplate(question.questionType === "OPTIONS" ? "FREE" : null);
    setAllowResponseImages(question.allowResponseImages);
    setGeometryTypes(question.geometryTypes);
    setSelectedIconKey(question.iconKey);
    setPageState("FORM");
    setMinValue(question.minValue ?? null);
    setMaxValue(question.maxValue ?? null);
    setScaleOptionMode("MANUAL");
    setScaleStep(null);
    setIsPublic(question.isPublic);
    setTitle(question.name);
    setNotes(question.notes);
    setStep(1);
    setPendingFormData(null);
    setPreviewDraft(null);
    setReloadOnClose(false);
  }, [open, question, fetchQuestionUses]);

  const showError = (content: ReactNode) => {
    enqueueSnackbar(content, { variant: "error" });
  };

  const validateCurrentQuestion = () => {
    const isScale = characterType === "SCALE";
    if (!selectedIconKey || selectedIconKey.length === 0) {
      showError(<>Selecione um Í­cone para a questão.</>);
      return false;
    }
    if (isScale) {
      if (minValue === null || maxValue === null) {
        showError(<>Informe o valor mí­nimo e máximo da escala.</>);
        return false;
      }
      if (minValue >= maxValue) {
        showError(<>O valor mínimo deve ser menor que o máximo.</>);
        return false;
      }
    }
    if (type === "OPTIONS" && (!addedOptions || addedOptions.length === 0)) {
      setMinimumOptionsError(true);
      return false;
    }
    if (type === "OPTIONS" && isScale && addedOptions) {
      const invalidOption = addedOptions.find((option) => {
        const parsed = Number(option.text);
        if (Number.isNaN(parsed)) return true;
        if (minValue === null || maxValue === null) return true;
        return parsed < minValue || parsed > maxValue;
      });
      if (invalidOption) {
        showError(
          <>As opções devem ser números dentro do intervalo da escala.</>,
        );
        return false;
      }
    }
    if (hasAssociatedGeometry && geometryTypes.length === 0) {
      showError(<>Nenhum tipo de geometria selecionado!</>);
      return false;
    }

    return true;
  };

  const buildPreviewDraft = (formData: FormData): QuestionCreationDraft => {
    const notes = String(formData.get("notes") ?? "");

    return {
      name: String(formData.get("name") ?? ""),
      notes: notes.length > 0 ? notes : null,
      iconKey: selectedIconKey ?? "",
      isPublic,
      minValue: minValue ?? null,
      maxValue: maxValue ?? null,
      questionType: type as QuestionTypes,
      characterType: characterType as QuestionResponseCharacterTypes,
      optionType:
        type === "OPTIONS" ? (selectionType as OptionTypes | null) : null,
      options: addedOptions ?? [],
      allowResponseImages: allowResponseImages,
      hasAssociatedGeometry: hasAssociatedGeometry === true,
      geometryTypes:
        hasAssociatedGeometry === true ?
          (geometryTypes as QuestionGeometryTypes[])
        : [],
    };
  };

  const handleSubmit: FormEventHandler<HTMLDivElement> &
    FormEventHandler<HTMLFormElement> = (event) => {
    if (openDeleteQuestionDialog) {
      return;
    }
    if (!(event.currentTarget instanceof HTMLFormElement)) {
      return;
    }
    event.preventDefault();

    if (pageState !== "FORM") {
      return;
    }

    if (step === 1) {
      if (!validateCurrentQuestion()) {
        return;
      }

      const formData = new FormData(event.currentTarget);
      if (question) {
        formData.set("questionId", String(question.id));
      }
      setPendingFormData(formData);
      setPreviewDraft(buildPreviewDraft(formData));
      setStep(2);
      return;
    }

    if (!pendingFormData) {
      return;
    }

    const submitQuestion = isEditing ? updateQuestion : createQuestion;
    void submitQuestion({
      data: pendingFormData,
      projectOptions: { loadingMessage: "Salvando questão..." },
    });
  };

  const handleCancel = () => {
    if (isEditing && step === 1) {
      setOpenDeleteQuestionDialog(true);
      return;
    }
    if (step === 2) {
      setStep(1);
      return;
    }

    handleClose();
  };

  return (
    <CDialog
      onClose={handleClose}
      open={open}
      isForm
      fullScreen
      onSubmit={handleSubmit}
      title={isEditing ? "Editar questão" : "Criar questão"}
      confirmChildren={step === 1 ? <IconArrowForwardUp /> : <IconCheck />}
      cancelChildren={
        pageState === "FORM" ?
          isEditing && step === 1 ?
            <IconTrash />
          : <IconArrowBackUp />
        : undefined
      }
      disableCancelButton={step === 1 && !isEditing}
      cancelColor={isEditing && step === 1 ? "error" : "primary"}
      onCancel={handleCancel}
      confirmLoading={isPending}
      disableConfirmButton={
        isPending ||
        pageState !== "FORM" ||
        (step === 1 &&
          (hasAssociatedGeometry === null ||
            selectedIconKey === null ||
            characterType === null ||
            type === null ||
            (characterType === "SCALE" &&
              (minValue === null || maxValue === null)))) ||
        (step === 2 && !pendingFormData)
      }
    >
      <div className="flex h-full flex-col gap-4">
        <Stepper activeStep={step - 1}>
          {steps.map((label) => (
            <Step key={label}>
              <StepLabel>{label}</StepLabel>
            </Step>
          ))}
        </Stepper>
        {isFetchingQuestionUses && (
          <CLinearProgress label="Buscando usos da questão..." />
        )}

        {isEditing && !isFetchingQuestionUses && !!questionUses && (
          <QuestionUses questionUses={questionUses} />
        )}

        <div
          className={
            (
              !isPending &&
              pageState === "FORM" &&
              step === 1 &&
              !isFetchingQuestionUses
            ) ?
              ""
            : "hidden"
          }
        >
          <input type="hidden" name="formUse" value={formUse} />
          <QuestionCreationFormStep
            formUse={formUse}
            categoryId={activeCategoryId}
            categoryName={activeCategoryName}
            subcategoryId={activeSubcategoryId ?? undefined}
            subcategoryName={activeSubcategoryName ?? undefined}
            title={title}
            notes={notes}
            type={type}
            characterType={characterType}
            hasAssociatedGeometry={hasAssociatedGeometry}
            geometryTypes={geometryTypes}
            currentOption={currentOption}
            addedOptions={addedOptions}
            selectionType={selectionType}
            minumumOptionsError={minumumOptionsError}
            questionTemplate={questionTemplate}
            selectedIconKey={selectedIconKey}
            isPublic={isPublic}
            allowResponseImages={allowResponseImages}
            minValue={minValue}
            maxValue={maxValue}
            scaleOptionMode={scaleOptionMode}
            scaleStep={scaleStep}
            isQuestionUsed={!!questionUses && questionUses.forms.length > 0}
            onTitleChange={setTitle}
            onNotesChange={setNotes}
            onQuestionTemplateChange={handleQuestionTemplate}
            onRemoveOption={handleRemoveOption}
            onTypeChange={setType}
            onCharacterTypeChange={setCharacterType}
            onHasAssociatedGeometryChange={setHasAssociatedGeometry}
            onGeometryTypesChange={setGeometryTypes}
            onCurrentOptionChange={setCurrentOption}
            onAddedOptionsChange={setAddedOptions}
            onSelectionTypeChange={setSelectionType}
            onMinimumOptionsErrorChange={setMinimumOptionsError}
            onSelectedIconKeyChange={setSelectedIconKey}
            onIsPublicChange={setIsPublic}
            onAllowResponseImagesChange={setAllowResponseImages}
            onMinValueChange={setMinValue}
            onMaxValueChange={setMaxValue}
            onScaleOptionModeChange={setScaleOptionMode}
            onScaleStepChange={setScaleStep}
            showError={showError}
          />
          {question && (
            <input type="hidden" name="questionId" value={question.id} />
          )}
        </div>

        <div
          className={
            !isPending && pageState === "FORM" && step === 2 ? "" : "hidden"
          }
        >
          {previewDraft && (
            <QuestionCreationPreviewStep
              draft={previewDraft}
              categoryName={activeCategoryName}
              subcategoryName={activeSubcategoryName ?? undefined}
              categoryAllowsGeometryAssociation={
                categoryAllowsGeometryAssociation
              }
              subcategoryAllowsGeometryAssociation={
                subcategoryAllowsGeometryAssociation
              }
            />
          )}
        </div>

        {pageState === "SUCCESS" && (
          <div className="flex flex-col items-center">
            <h5 className="text-center text-xl font-semibold">
              {isEditing ? "Questão editada!" : "Questão criada!"}
            </h5>
            <div className="flex justify-center">
              <IconCheck className="h-32 w-32 text-2xl text-green-500" />
            </div>
            {!isEditing && (
              <CButton onClick={resetModal}>Criar nova questão</CButton>
            )}
          </div>
        )}
      </div>
      <QuestionDeletionDialog
        open={openDeleteQuestionDialog}
        onClose={() => {
          setOpenDeleteQuestionDialog(false);
        }}
        onDeleted={() => {
          fetchCategoriesAfterCreation();
          resetModal();
          onClose();
        }}
        questionId={question?.id}
        questionName={question?.name}
      />
    </CDialog>
  );
};

export default QuestionCreation;
