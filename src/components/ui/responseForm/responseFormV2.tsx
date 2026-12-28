"use client";

import CButton from "@/components/ui/cButton";
import CalculationSynchronizer from "@/components/ui/responseForm/calculationSynchronizer";
import ControlledResponseQuestionField from "@/components/ui/responseForm/controlledResponseQuestionField";
import DriveFolderUrlDialog from "@/components/ui/responseForm/driveFolderUrlDialog";
import FilledQuestionsCounter from "@/components/ui/responseForm/filledQuestionsCounter";
import ResponseFormCategory from "@/components/ui/responseForm/responseFormCategory";
import ResponseFormDriveControls from "@/components/ui/responseForm/responseFormDriveControls";
import ResponseFormFormItemGeometryControls from "@/components/ui/responseForm/responseFormFormItemGeometryControls";
import ResponseFormGeometryControls from "@/components/ui/responseForm/responseFormGeometryControls";
import ResponseFormQuestionCard from "@/components/ui/responseForm/responseFormQuestionCard";
import ResponseFormSubcategory from "@/components/ui/responseForm/responseFormSubcategory";
import dayjs from "@/lib/dayjs";
import {
  buildDateResponseFormatByQuestionId,
  deserializeResponseFormValues,
} from "@/lib/responseForm/responseForm";
import type {
  FormSubmissionCategoryItem,
  FormSubmissionQuestionItem,
  FormSubmissionSubcategoryItem,
  GetFormSubmissionDataResult,
} from "@/lib/serverFunctions/queries/formSubmission";
import {
  type FormItemGeometry,
  type FormValues,
  type ResponseFormGeometry,
  type ResponseGeometry,
  type SerializedFormValues,
  type SerializedResponseQuestionValue,
  type SimpleMention,
  isAttachmentResponseValue,
} from "@/lib/types/formSubmission/responseFormTypes";
import { isFormSubmissionSubcategoryItem } from "@/lib/utils/formSubmissionUtils";
import { Divider } from "@mui/material";
import { IconBrandGoogleDrive } from "@tabler/icons-react";
import {
  type ReactNode,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { type Control, useForm } from "react-hook-form";
import { Virtuoso } from "react-virtuoso";

export type ResponseFormChangeSource = "user" | "reset";

export type ResponseFormValuesChange = {
  values: FormValues;
  serializedValues: SerializedFormValues;
  source: ResponseFormChangeSource;
};

export type ResponseFormGeometriesChange = {
  geometries: ResponseFormGeometry[];
  source: ResponseFormChangeSource;
};

export type ResponseFormFormItemGeometriesChange = {
  formItemGeometries: FormItemGeometry[];
  source: ResponseFormChangeSource;
};

export type ResponseFormResetData = Pick<
  GetFormSubmissionDataResult,
  "responsesFormValues" | "geometries"
> & {
  formItemGeometries?: FormItemGeometry[];
};

export type ResponseFormV2Handle = {
  reset: (data: ResponseFormResetData) => void;
  submit: () => void;
};

export type ResponseFormDriveFolder = {
  url: string | null;
  attachmentScope: string;
  onSave: (url: string | null) => string | void | Promise<string | void>;
};

type ResponseFormV2Props = {
  driveFolder?: ResponseFormDriveFolder;
  formSubmission: GetFormSubmissionDataResult;
  readOnly: boolean;
  header?: ReactNode;
  footer?: ReactNode;
  disableFilledQuestionsCounter?: boolean;
  locationPolygonGeoJson?: string | null;
  onValuesChange?: (change: ResponseFormValuesChange) => void;
  onGeometriesChange?: (change: ResponseFormGeometriesChange) => void;
  onFormItemGeometriesChange?: (
    change: ResponseFormFormItemGeometriesChange,
  ) => void;
  onSubmit?: (values: FormValues) => void;
};

type ResponseFormVirtuosoContext = {
  control: Control<FormValues>;
  disableFilledQuestionsCounter: boolean;
  footer?: ReactNode;
  header?: ReactNode;
  totalQuestions: number;
};

const ResponseFormVirtuosoHeader = ({
  context,
}: {
  context?: ResponseFormVirtuosoContext;
}) => <>{context?.header}</>;

const ResponseFormVirtuosoFooter = ({
  context,
}: {
  context?: ResponseFormVirtuosoContext;
}) => {
  if (!context) return null;

  return (
    <>
      {!context.disableFilledQuestionsCounter && ( // If there is a footer, the filled questions counter is rendered at the to of the footer
        <>
          <Divider />
          <div className="mt-2 px-2">
            <FilledQuestionsCounter
              control={context.control}
              totalQuestions={context.totalQuestions}
            />
          </div>
          <Divider sx={{ mt: 1 }} />
        </>
      )}
      {context.footer}
    </>
  );
};

const countQuestions = (categories: FormSubmissionCategoryItem[]) =>
  categories.reduce(
    (total, category) =>
      total +
      category.categoryChildren.reduce(
        (categoryTotal, child) =>
          categoryTotal +
          (isFormSubmissionSubcategoryItem(child) ? child.questions.length : 1),
        0,
      ),
    0,
  );

const ResponseFormV2 = forwardRef<ResponseFormV2Handle, ResponseFormV2Props>(
  (
    {
      formSubmission,
      readOnly,
      header,
      footer,
      driveFolder,
      disableFilledQuestionsCounter = false,
      locationPolygonGeoJson = null,
      onValuesChange,
      onGeometriesChange,
      onFormItemGeometriesChange,
      onSubmit,
    },
    ref,
  ) => {
    const categories = formSubmission.formStructure.categories;
    const defaultResponseFormValues = useMemo(
      () =>
        deserializeResponseFormValues(
          formSubmission.responsesFormValues,
          categories,
        ),
      [categories, formSubmission.responsesFormValues],
    );
    const dateFormatByQuestionId = useMemo(
      () => buildDateResponseFormatByQuestionId(categories),
      [categories],
    );
    const calculations = useMemo(
      () => formSubmission.formStructure.calculations ?? [],
      [formSubmission.formStructure.calculations],
    );
    const calculationByQuestionId = useMemo(
      () =>
        new Map(
          calculations.map((calculation) => [
            calculation.targetQuestionId,
            calculation,
          ]),
        ),
      [calculations],
    );
    const totalQuestions = useMemo(
      () => countQuestions(categories),
      [categories],
    );
    const { control, getValues, handleSubmit, reset, setValue, subscribe } =
      useForm<FormValues>({
        mode: "onChange",
        defaultValues: defaultResponseFormValues,
      });
    const changeSourceRef = useRef<ResponseFormChangeSource>("reset");
    const serializeValue = useCallback(
      (questionId: string, value: FormValues[string] | undefined) => {
        const normalizedValue = value === undefined ? null : value;

        if (dayjs.isDayjs(normalizedValue)) {
          const format = dateFormatByQuestionId.get(questionId);
          return format && normalizedValue.isValid() ?
              normalizedValue.format(format)
            : null;
        }

        return normalizedValue as SerializedResponseQuestionValue;
      },
      [dateFormatByQuestionId],
    );
    const serializeAllValues = useCallback(
      (values: FormValues): SerializedFormValues => {
        const serializedValues: SerializedFormValues = {};
        Object.entries(values).forEach(([questionId, value]) => {
          serializedValues[questionId] = serializeValue(questionId, value);
        });
        return serializedValues;
      },
      [serializeValue],
    );
    const serializedValuesRef = useRef(
      serializeAllValues(defaultResponseFormValues),
    );

    const markUserChange = useCallback(() => {
      changeSourceRef.current = "user";
    }, []);
    const [driveFolderDialogOpen, setDriveFolderDialogOpen] = useState(false);
    const hasHeader =
      !!driveFolder || (header !== undefined && header !== null);
    const hasFooter = footer !== undefined && footer !== null;
    const virtuosoComponents = useMemo(
      () => ({
        ...(hasHeader ? { Header: ResponseFormVirtuosoHeader } : {}),
        ...(hasFooter ? { Footer: ResponseFormVirtuosoFooter } : {}),
      }),
      [hasFooter, hasHeader],
    );
    const virtuosoContext: ResponseFormVirtuosoContext = {
      control,
      disableFilledQuestionsCounter,
      footer,
      header: (
        <>
          {header}
          {driveFolder && (
            <div className="flex justify-end pb-2">
              <CButton
                type="button"
                tooltip="Pasta dos anexos"
                onClick={() => setDriveFolderDialogOpen(true)}
              >
                <IconBrandGoogleDrive /> Drive
              </CButton>
            </div>
          )}
        </>
      ),
      totalQuestions,
    };
    const [geometries, setGeometries] = useState<ResponseFormGeometry[]>(
      () => formSubmission.geometries,
    );
    const [formItemGeometries, setFormItemGeometries] = useState<
      FormItemGeometry[]
    >(() => formSubmission.formItemGeometries ?? []);
    const [expandedCategoryIds, setExpandedCategoryIds] = useState(
      () => new Set(categories.map((category) => category.categoryId)),
    );
    const [expandedSubcategoryIds, setExpandedSubcategoryIds] = useState(
      () =>
        new Set(
          categories.flatMap((category) =>
            category.categoryChildren.flatMap((child) =>
              isFormSubmissionSubcategoryItem(child) ?
                [child.subcategoryId]
              : [],
            ),
          ),
        ),
    );

    const attachmentQuestions = useMemo(
      () =>
        categories
          .flatMap(({ categoryChildren }) =>
            categoryChildren.flatMap((item) =>
              isFormSubmissionSubcategoryItem(item) ? item.questions : [item],
            ),
          )
          .filter((question) => question.questionType === "ATTACHMENT"),
      [categories],
    );

    const questionsForMention = useMemo(() => {
      const questions: SimpleMention[] = [];
      categories.forEach((category) => {
        category.categoryChildren.forEach((child) => {
          const appendQuestion = (question: FormSubmissionQuestionItem) => {
            questions.push({
              id: String(question.questionId),
              display: `${question.categoryName} ➤${question.subcategoryName ? ` ${question.subcategoryName} ` : ""}➤ ${question.name}`,
            });
          };

          if (isFormSubmissionSubcategoryItem(child)) {
            child.questions.forEach(appendQuestion);
          } else {
            appendQuestion(child);
          }
        });
      });
      return questions;
    }, [categories]);

    const resetSerializedValues = useCallback(
      (values: SerializedFormValues) => {
        changeSourceRef.current = "reset";
        reset(deserializeResponseFormValues(values, categories));
      },
      [categories, reset],
    );

    const resetFormSubmission = useCallback(
      (data: ResponseFormResetData) => {
        resetSerializedValues(data.responsesFormValues);
        setGeometries(data.geometries);
        setFormItemGeometries(data.formItemGeometries ?? []);
        onGeometriesChange?.({
          geometries: data.geometries,
          source: "reset",
        });
        onFormItemGeometriesChange?.({
          formItemGeometries: data.formItemGeometries ?? [],
          source: "reset",
        });
      },
      [onGeometriesChange, onFormItemGeometriesChange, resetSerializedValues],
    );

    const setAttachmentFolderLinks = (links: Record<number, string>) => {
      for (const [questionId, storageLink] of Object.entries(links)) {
        const current = getValues(questionId);
        const attachment =
          isAttachmentResponseValue(current) ? current : (
            {
              registered: false,
              uploaded: false,
            }
          );
        if (
          isAttachmentResponseValue(current) &&
          current.storageLink === storageLink
        ) {
          continue;
        }
        markUserChange();
        setValue(
          questionId,
          { ...attachment, storageLink },
          { shouldDirty: true },
        );
      }
    };

    useImperativeHandle(
      ref,
      () => ({
        reset: resetFormSubmission,
        submit: () => {
          if (onSubmit) {
            void handleSubmit(onSubmit)();
          }
        },
      }),
      [handleSubmit, onSubmit, resetFormSubmission],
    );

    useEffect(() => {
      const unsubscribe = subscribe({
        formState: { values: true },
        callback: ({ values, name }) => {
          if (name === undefined) {
            // If name is undefined, this is a reset, so we need to serialize all values
            serializedValuesRef.current = serializeAllValues(values);
          } else {
            serializedValuesRef.current[name] = serializeValue(
              name,
              values[name],
            );
          }

          // Notify the parent with the new values in their unserialized and serialized format
          onValuesChange?.({
            values,
            serializedValues: serializedValuesRef.current,
            source: changeSourceRef.current,
          });
        },
      });

      // Trigger the initial value notification
      changeSourceRef.current = "reset";
      reset(getValues());

      return unsubscribe;
    }, [
      getValues,
      onValuesChange,
      reset,
      serializeAllValues,
      serializeValue,
      subscribe,
    ]);

    const handleCategoryExpandedChange = useCallback(
      (categoryId: number, expanded: boolean) => {
        setExpandedCategoryIds((current) => {
          const next = new Set(current);
          expanded ? next.add(categoryId) : next.delete(categoryId);
          return next;
        });
      },
      [],
    );
    const handleSubcategoryExpandedChange = useCallback(
      (subcategoryId: number, expanded: boolean) => {
        setExpandedSubcategoryIds((current) => {
          const next = new Set(current);
          expanded ? next.add(subcategoryId) : next.delete(subcategoryId);
          return next;
        });
      },
      [],
    );
    const handleResponseGeometryChange = ({
      questionId,
      geometries: questionGeometries,
    }: {
      questionId: number;
      geometries: ResponseGeometry[];
    }) => {
      const nextGeometries =
        geometries.some((item) => item.questionId === questionId) ?
          geometries.map((item) =>
            item.questionId === questionId ?
              { questionId, geometries: questionGeometries }
            : item,
          )
        : [...geometries, { questionId, geometries: questionGeometries }];
      setGeometries(nextGeometries);
      onGeometriesChange?.({
        geometries: nextGeometries,
        source: "user",
      });
    };
    const handleFormItemGeometryChange = (
      formItemId: number,
      itemType: "CATEGORY" | "SUBCATEGORY",
      targetGeometries: ResponseGeometry[],
    ) => {
      const next =
        formItemGeometries.some((item) => item.formItemId === formItemId) ?
          formItemGeometries.map((item) =>
            item.formItemId === formItemId ?
              { formItemId, itemType, geometries: targetGeometries }
            : item,
          )
        : [
            ...formItemGeometries,
            { formItemId, itemType, geometries: targetGeometries },
          ];
      setFormItemGeometries(next);
      onFormItemGeometriesChange?.({
        formItemGeometries: next,
        source: "user",
      });
    };
    return (
      <>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (onSubmit) {
              void handleSubmit(onSubmit)(event);
            }
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();

            const elements = Array.from(event.currentTarget.elements);
            const currentIndex = elements.indexOf(event.target as Element);
            for (
              let index = currentIndex + 1;
              index < elements.length;
              index++
            ) {
              const element = elements[index] as HTMLElement;
              const realInput =
                element.tagName === "INPUT" ?
                  element
                : (element.querySelector("input") as HTMLElement | null);
              if (realInput) {
                realInput.focus();
                return;
              }
            }
          }}
          className="flex h-full min-h-0 w-full flex-1 flex-col"
        >
          <CalculationSynchronizer
            calculations={calculations}
            control={control}
            setValue={setValue}
          />
          <div className="min-h-0 flex-1">
            <Virtuoso
              data={categories}
              components={virtuosoComponents}
              context={virtuosoContext}
              style={{ height: "100%", overflowX: "hidden" }}
              computeItemKey={(_, category) =>
                `category-${category.categoryId}`
              }
              itemContent={(_, category) => (
                <div className="pb-2">
                  <Category
                    category={category}
                    calculationByQuestionId={calculationByQuestionId}
                    geometries={geometries}
                    questionsForMention={questionsForMention}
                    readOnly={readOnly}
                    formItemGeometries={formItemGeometries}
                    onFormItemGeometryChange={handleFormItemGeometryChange}
                    expanded={expandedCategoryIds.has(category.categoryId)}
                    onExpandedChange={handleCategoryExpandedChange}
                    expandedSubcategoryIds={expandedSubcategoryIds}
                    onSubcategoryExpandedChange={
                      handleSubcategoryExpandedChange
                    }
                    locationPolygonGeoJson={locationPolygonGeoJson}
                    onResponseGeometryChange={handleResponseGeometryChange}
                    control={control}
                    onUserChange={markUserChange}
                  />
                </div>
              )}
            />
          </div>
          {(footer === undefined || footer === null) &&
            !disableFilledQuestionsCounter && (
              <>
                <Divider />
                <div className="mt-2 px-2">
                  <FilledQuestionsCounter
                    control={control}
                    totalQuestions={totalQuestions}
                  />
                </div>
              </>
            )}
        </form>
        {driveFolder && (
          <DriveFolderUrlDialog
            open={driveFolderDialogOpen}
            driveFolderUrl={driveFolder.url}
            isFilling={!readOnly}
            attachmentScope={driveFolder.attachmentScope}
            attachmentQuestions={attachmentQuestions}
            hasAttachmentFolderLink={(questionId) => {
              const value = getValues(String(questionId));
              return (
                isAttachmentResponseValue(value) && !!value.storageLink?.trim()
              );
            }}
            onClose={() => setDriveFolderDialogOpen(false)}
            onSaveFolder={driveFolder.onSave}
            onApplyAttachmentLinks={setAttachmentFolderLinks}
          />
        )}
      </>
    );
  },
);

ResponseFormV2.displayName = "ResponseFormV2";

type FormSubmissionCalculations = NonNullable<
  GetFormSubmissionDataResult["formStructure"]["calculations"]
>;

type CalculationByQuestionId = Map<number, FormSubmissionCalculations[number]>;

type SharedQuestionProps = {
  calculationByQuestionId: CalculationByQuestionId;
  geometries: ResponseFormGeometry[];
  formItemGeometries?: FormItemGeometry[];
  onFormItemGeometryChange?: (
    formItemId: number,
    itemType: "CATEGORY" | "SUBCATEGORY",
    geometries: ResponseGeometry[],
  ) => void;
  questionsForMention: SimpleMention[];
  locationPolygonGeoJson: string | null;
  onResponseGeometryChange: (params: ResponseFormGeometry) => void;
  control: Control<FormValues, unknown, FormValues>;
  readOnly: boolean;
  onUserChange: () => void;
};

const Category = ({
  category,
  calculationByQuestionId,
  geometries,
  formItemGeometries,
  onFormItemGeometryChange,
  questionsForMention,
  locationPolygonGeoJson,
  onResponseGeometryChange,
  control,
  readOnly,
  onUserChange,
  expanded,
  onExpandedChange,
  expandedSubcategoryIds,
  onSubcategoryExpandedChange,
}: SharedQuestionProps & {
  category: FormSubmissionCategoryItem;
  expanded: boolean;
  onExpandedChange: (categoryId: number, expanded: boolean) => void;
  expandedSubcategoryIds: Set<number>;
  onSubcategoryExpandedChange: (
    subcategoryId: number,
    expanded: boolean,
  ) => void;
}) => (
  <ResponseFormCategory
    category={category}
    expanded={expanded}
    actions={
      category.allowGeometryAssociation && category.formItemId !== undefined ?
        <div className="flex items-center">
          <ResponseFormFormItemGeometryControls
            formItemId={category.formItemId}
            itemType="CATEGORY"
            targetName={category.name}
            geometries={formItemGeometries ?? []}
            locationPolygonGeoJson={locationPolygonGeoJson}
            finalized={readOnly}
            geometryTypes={category.geometryTypes}
            onGeometriesChange={onFormItemGeometryChange ?? (() => undefined)}
          />
        </div>
      : undefined
    }
    onExpandedChange={(nextExpanded) =>
      onExpandedChange(category.categoryId, nextExpanded)
    }
  >
    <>
      {category.categoryChildren.map((child) =>
        isFormSubmissionSubcategoryItem(child) ?
          <Subcategory
            key={`subcategory-${child.subcategoryId}`}
            {...{
              calculationByQuestionId,
              geometries,
              formItemGeometries,
              onFormItemGeometryChange,
              questionsForMention,
              locationPolygonGeoJson,
              onResponseGeometryChange,
              control,
              readOnly,
              onUserChange,
            }}
            subcategory={child}
            expanded={expandedSubcategoryIds.has(child.subcategoryId)}
            onExpandedChange={onSubcategoryExpandedChange}
          />
        : <Question
            key={`question-${child.questionId}`}
            {...{
              calculationByQuestionId,
              geometries,
              questionsForMention,
              locationPolygonGeoJson,
              onResponseGeometryChange,
              control,
              readOnly,
              onUserChange,
            }}
            question={child}
          />,
      )}
    </>
  </ResponseFormCategory>
);

const Subcategory = ({
  subcategory,
  expanded,
  onExpandedChange,
  ...sharedProps
}: SharedQuestionProps & {
  subcategory: FormSubmissionSubcategoryItem;
  expanded: boolean;
  onExpandedChange: (subcategoryId: number, expanded: boolean) => void;
}) => (
  <ResponseFormSubcategory
    subcategory={subcategory}
    expanded={expanded}
    actions={
      (
        subcategory.allowGeometryAssociation &&
        subcategory.formItemId !== undefined
      ) ?
        <div className="flex items-center">
          <ResponseFormFormItemGeometryControls
            formItemId={subcategory.formItemId}
            itemType="SUBCATEGORY"
            targetName={subcategory.name}
            geometries={sharedProps.formItemGeometries ?? []}
            locationPolygonGeoJson={sharedProps.locationPolygonGeoJson}
            finalized={sharedProps.readOnly}
            geometryTypes={subcategory.geometryTypes}
            onGeometriesChange={
              sharedProps.onFormItemGeometryChange ?? (() => undefined)
            }
          />
        </div>
      : undefined
    }
    onExpandedChange={(nextExpanded) =>
      onExpandedChange(subcategory.subcategoryId, nextExpanded)
    }
  >
    <>
      {subcategory.questions.map((question) => (
        <Question
          key={question.questionId}
          {...sharedProps}
          question={question}
        />
      ))}
    </>
  </ResponseFormSubcategory>
);

const Question = ({
  question,
  calculationByQuestionId,
  geometries,
  questionsForMention,
  locationPolygonGeoJson,
  onResponseGeometryChange,
  control,
  readOnly,
  onUserChange,
}: SharedQuestionProps & { question: FormSubmissionQuestionItem }) => {
  const calculation = calculationByQuestionId.get(question.questionId);

  return (
    <ResponseFormQuestionCard
      question={question}
      calculationExpression={calculation?.expression}
      questionsForMention={questionsForMention}
      questionControls={
        <>
          <ResponseFormGeometryControls
            question={question}
            geometries={geometries}
            locationPolygonGeoJson={locationPolygonGeoJson}
            finalized={readOnly}
            handleResponseGeometryChange={onResponseGeometryChange}
          />
          {question.questionType === "ATTACHMENT" && (
            <ResponseFormDriveControls
              control={control}
              questionId={question.questionId}
              readOnly={readOnly}
            />
          )}
        </>
      }
    >
      <ControlledResponseQuestionField
        question={question}
        calculationExpression={calculation?.expression}
        control={control}
        finalized={readOnly}
        onUserChange={onUserChange}
      />
    </ResponseFormQuestionCard>
  );
};

export default ResponseFormV2;
