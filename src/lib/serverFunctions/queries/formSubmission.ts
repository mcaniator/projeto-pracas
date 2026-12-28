import { BooleanResponseValue } from "@/lib/enums/formSubmissionResponse";
import { prisma } from "@/lib/prisma";
import { getFormSubmissionResponseGeometries } from "@/lib/serverFunctions/serverOnly/geometries";
import type { SerializedFormValues } from "@/lib/types/formSubmission/responseFormTypes";
import type { FormItemGeometry } from "@/lib/types/formSubmission/responseFormTypes";
import type {
  CategoryItem,
  QuestionItem,
  SubcategoryItem,
} from "@/lib/types/forms/formStructure";
import { FormItemUtils } from "@/lib/utils/formTreeUtils";
import {
  deserializeResponseGeometriesFromWkt,
  groupResponseGeometriesByQuestion,
} from "@/lib/utils/responseGeometry";

import { getFormStructure } from "./form";

export type FormSubmissionQuestionItem = Omit<QuestionItem, "options"> & {
  id: number;
  options?: {
    id: number;
    text: string;
    isOverridable: boolean;
  }[];
};

export type FormSubmissionSubcategoryItem = Omit<
  SubcategoryItem,
  "questions"
> & {
  id: number;
  questions: FormSubmissionQuestionItem[];
};

export type FormSubmissionCategoryItem = Omit<
  CategoryItem,
  "categoryChildren"
> & {
  id: number;
  categoryChildren: (
    FormSubmissionQuestionItem | FormSubmissionSubcategoryItem
  )[];
};

export type GetFormSubmissionDataParams = {
  formSubmissionId: number;
  includeCalculations: boolean;
  publicQuestionsOnly?: boolean;
};

export const getFormSubmissionResponsesAndFilterEmptyCategoriesAndSubcategories =
  async ({
    categories,
    formSubmissionId,
    publicQuestionsOnly,
  }: {
    categories: CategoryItem[];
    formSubmissionId: number;
    publicQuestionsOnly: boolean;
  }) => {
    const [responses, responseOptions, attachments] = await Promise.all([
      prisma.response.findMany({
        where: {
          formSubmissionId,
          question: publicQuestionsOnly ? { isPublic: true } : undefined,
        },
        select: { questionId: true, response: true },
      }),
      prisma.responseOption.findMany({
        where: {
          formSubmissionId,
          optionId: { not: null },
          question: publicQuestionsOnly ? { isPublic: true } : undefined,
        },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: {
          questionId: true,
          overrideValue: true,
          option: { select: { id: true } },
        },
      }),
      prisma.attachmentResponse.findMany({
        where: {
          formSubmissionId,
          question: publicQuestionsOnly ? { isPublic: true } : undefined,
        },
        orderBy: { id: "asc" },
        select: {
          questionId: true,
          registered: true,
          uploaded: true,
          storageLink: true,
        },
      }),
    ]);

    const attachmentByQuestionId = new Map(
      attachments.map(({ questionId, ...attachment }) => [
        questionId,
        attachment,
      ]),
    );
    const responseByQuestionId = new Map(
      responses.map((response) => [response.questionId, response.response]),
    );
    const responseOptionsByQuestionId = responseOptions.reduce<
      Map<number, typeof responseOptions>
    >((result, responseOption) => {
      const questionResponses = result.get(responseOption.questionId) ?? [];
      questionResponses.push(responseOption);
      result.set(responseOption.questionId, questionResponses);
      return result;
    }, new Map());
    const responsesFormValues: SerializedFormValues = {};

    const toQuestionItem = (
      question: QuestionItem,
    ): FormSubmissionQuestionItem => {
      const response = responseByQuestionId.get(question.questionId);
      const optionResponses =
        responseOptionsByQuestionId.get(question.questionId) ?? [];

      if (question.questionType === "WRITTEN") {
        if (
          question.characterType === "NUMBER" ||
          question.characterType === "PERCENTAGE" ||
          question.characterType === "SCALE"
        ) {
          responsesFormValues[question.questionId] =
            response ? Number(response) : null;
        } else {
          responsesFormValues[question.questionId] = response ?? null;
        }
      } else if (question.questionType === "COUNTER") {
        responsesFormValues[question.questionId] =
          response ? Number(response) : 0;
      } else if (question.questionType === "OPTIONS") {
        if (question.optionType === "RADIO") {
          const optionResponse = optionResponses[0];
          responsesFormValues[question.questionId] =
            optionResponse?.option?.id ?
              {
                value: optionResponse.option.id,
                override: optionResponse.overrideValue,
              }
            : null;
        } else if (question.optionType === "CHECKBOX") {
          responsesFormValues[question.questionId] = optionResponses.map(
            (optionResponse) => ({
              value: optionResponse.option!.id,
              override: optionResponse.overrideValue,
            }),
          );
        }
      } else if (question.questionType === "BOOLEAN") {
        responsesFormValues[question.questionId] =
          response === BooleanResponseValue.TRUE;
      } else if (question.questionType === "ATTACHMENT") {
        responsesFormValues[question.questionId] =
          attachmentByQuestionId.get(question.questionId) ?? null;
      }

      return {
        ...question,
        id: question.questionId,
        options: question.options?.map((option) => ({
          id: option.id,
          text: option.text,
          isOverridable: option.isOverridable ?? false,
        })),
      };
    };

    const filteredCategories = categories
      .map((category): FormSubmissionCategoryItem => ({
        ...category,
        id: category.categoryId,
        categoryChildren: category.categoryChildren.reduce<
          FormSubmissionCategoryItem["categoryChildren"]
        >((children, child) => {
          if (FormItemUtils.isSubcategoryType(child)) {
            const questions = child.questions.map(toQuestionItem);
            if (questions.length > 0) {
              children.push({
                ...child,
                id: child.subcategoryId,
                questions,
              });
            }
            return children;
          }

          children.push(toQuestionItem(child));
          return children;
        }, []),
      }))
      .filter((category) => category.categoryChildren.length > 0);

    return { filteredCategories, responsesFormValues };
  };

export const getFormSubmissionData = async ({
  formSubmissionId,
  includeCalculations,
  publicQuestionsOnly = false,
}: GetFormSubmissionDataParams) => {
  const formSubmission = await prisma.formSubmission.findUnique({
    where: { id: formSubmissionId },
    select: { formId: true, driveFolderUrl: !publicQuestionsOnly },
  });

  if (!formSubmission) {
    throw new Error("Submissão de formulário não encontrada");
  }

  const { formId } = formSubmission;
  const [formStructure, rawGeometries, rawFormItemGeometries] =
    await Promise.all([
      getFormStructure({
        formId,
        publicQuestionsOnly,
        includeCalculations,
      }),
      getFormSubmissionResponseGeometries({
        formSubmissionId,
        publicQuestionsOnly,
      }),
      prisma.$queryRaw<
        {
          id: number;
          formItemId: number;
          itemType: "CATEGORY" | "SUBCATEGORY";
          geometry: string | null;
          description: string | null;
        }[]
      >`
        SELECT
          fig.id,
          fig.form_item_id AS "formItemId",
          CASE WHEN fi.subcategory_id IS NULL
            THEN 'CATEGORY'
            ELSE 'SUBCATEGORY'
          END AS "itemType",
          ST_AsText(fig.geometry) AS geometry,
          fig.description
        FROM form_item_geometry fig
        INNER JOIN form_item fi ON fi.id = fig.form_item_id
        WHERE fig.form_submission_id = ${formSubmissionId}
          AND fig.active = TRUE
        ORDER BY fig.id
      `,
    ]);

  const formItemGeometriesByItem = new Map<number, FormItemGeometry>();
  for (const row of rawFormItemGeometries) {
    const current =
      formItemGeometriesByItem.get(row.formItemId) ??
      ({
        formItemId: row.formItemId,
        itemType: row.itemType,
        geometries: [],
      } satisfies FormItemGeometry);
    for (const geometry of deserializeResponseGeometriesFromWkt(row.geometry)) {
      current.geometries.push({
        ...geometry,
        localId: String(row.id),
        description: row.description,
      });
    }
    formItemGeometriesByItem.set(row.formItemId, current);
  }

  const { filteredCategories, responsesFormValues } =
    await getFormSubmissionResponsesAndFilterEmptyCategoriesAndSubcategories({
      categories: formStructure.categories,
      formSubmissionId,
      publicQuestionsOnly,
    });

  return {
    formStructure: {
      formId: formStructure.formId,
      formName: formStructure.formName,
      categories: filteredCategories,
      ...(includeCalculations ?
        { calculations: formStructure.calculations ?? [] }
      : {}),
    },
    driveFolderUrl: formSubmission.driveFolderUrl ?? null,
    responsesFormValues,
    geometries: groupResponseGeometriesByQuestion(rawGeometries),
    ...(formItemGeometriesByItem.size > 0 ?
      { formItemGeometries: Array.from(formItemGeometriesByItem.values()) }
    : {}),
  };
};

export type GetFormSubmissionDataResult = Omit<
  Awaited<ReturnType<typeof getFormSubmissionData>>,
  "formItemGeometries"
> & {
  formItemGeometries?: import("@/lib/types/formSubmission/responseFormTypes").FormItemGeometry[];
};
