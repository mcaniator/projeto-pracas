"use client";

import QuestionResponseRenderer from "@/components/ui/formSubmissionViewer/questionResponseRenderer";
import ResponseFormCategory from "@/components/ui/responseForm/responseFormCategory";
import ResponseFormGeometryControls from "@/components/ui/responseForm/responseFormGeometryControls";
import ResponseFormQuestionCard from "@/components/ui/responseForm/responseFormQuestionCard";
import ResponseFormSubcategory from "@/components/ui/responseForm/responseFormSubcategory";
import ResponseQuestionFieldRenderer from "@/components/ui/responseForm/responseQuestionFieldRenderer";
import type { FormSubmissionQuestionItem } from "@/lib/serverFunctions/queries/formSubmission";
import {
  ResponseFormGeometry,
  ResponseQuestionValue,
} from "@/lib/types/formSubmission/responseFormTypes";
import { resolveQuestionValue } from "@/lib/utils/formSubmissionViewer/formSubmissionViewerUtils";
import { useEffect, useMemo, useState } from "react";

import type { QuestionCreationDraft } from "./questionCreationTypes";

const buildPreviewQuestion = ({
  draft,
  categoryName,
  subcategoryName,
}: {
  draft: QuestionCreationDraft;
  categoryName: string | undefined;
  subcategoryName: string | undefined;
}): FormSubmissionQuestionItem => {
  const options =
    draft.questionType === "OPTIONS" ?
      draft.options.map((option, index) => ({
        id: -(index + 1),
        text: option.text,
        isOverridable: option.isOverridable,
      }))
    : [];

  return {
    id: -1,
    position: 0,
    questionId: -1,
    name: draft.name || "Questão sem título",
    iconKey: draft.iconKey,
    minValue: draft.minValue,
    maxValue: draft.maxValue,
    isPublic: draft.isPublic,
    notes: draft.notes,
    questionType: draft.questionType,
    characterType: draft.characterType,
    optionType: draft.optionType,
    categoryName: categoryName ?? "",
    subcategoryName: subcategoryName ?? null,
    options,
    geometryTypes: draft.hasAssociatedGeometry ? draft.geometryTypes : [],
  };
};

const QuestionCreationPreviewStep = ({
  draft,
  categoryName,
  subcategoryName,
  categoryNotes,
  subcategoryNotes,
  categoryAllowsGeometryAssociation,
  subcategoryAllowsGeometryAssociation,
}: {
  draft: QuestionCreationDraft;
  categoryName: string | undefined;
  subcategoryName: string | undefined;
  categoryNotes?: string | null;
  subcategoryNotes?: string | null;
  categoryAllowsGeometryAssociation?: boolean;
  subcategoryAllowsGeometryAssociation?: boolean;
}) => {
  const previewQuestion = useMemo(
    () => buildPreviewQuestion({ draft, categoryName, subcategoryName }),
    [draft, categoryName, subcategoryName],
  );
  const [value, setValue] = useState<ResponseQuestionValue>(null);
  const [geometries, setGeometries] = useState<ResponseFormGeometry[]>([]);
  const [categoryExpanded, setCategoryExpanded] = useState(true);
  const [subcategoryExpanded, setSubcategoryExpanded] = useState(true);

  useEffect(() => {
    // Prevents boolean question from being unfilled, as this does not happens in ResponseForm
    if (previewQuestion.questionType === "BOOLEAN" && value === null) {
      setValue(false);
    }
  }, [previewQuestion, value]);

  const resolvedValue = resolveQuestionValue(previewQuestion, value);
  const questionCard = (
    <ResponseFormQuestionCard
      question={previewQuestion}
      questionsForMention={[]}
      questionControls={
        <>
          <ResponseFormGeometryControls
            question={previewQuestion}
            geometries={geometries}
            locationPolygonGeoJson={null}
            finalized={false}
            handleResponseGeometryChange={(nextGeometry) => {
              setGeometries((prev) => {
                if (
                  prev.some(
                    (geometry) =>
                      geometry.questionId === nextGeometry.questionId,
                  )
                ) {
                  return prev.map((geometry) =>
                    geometry.questionId === nextGeometry.questionId ?
                      nextGeometry
                    : geometry,
                  );
                }

                return [...prev, nextGeometry];
              });
            }}
          />
        </>
      }
    >
      <ResponseQuestionFieldRenderer
        question={previewQuestion}
        value={value}
        onChange={setValue}
      />
    </ResponseFormQuestionCard>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h5 className="text-xl font-bold">Prévia de Preenchimento</h5>
        <ResponseFormCategory
          category={{
            name: categoryName ?? "Categoria",
            notes: categoryNotes ?? null,
            allowGeometryAssociation: categoryAllowsGeometryAssociation,
          }}
          expanded={categoryExpanded}
          onExpandedChange={(nextExpanded) => setCategoryExpanded(nextExpanded)}
        >
          {subcategoryName ?
            <ResponseFormSubcategory
              subcategory={{
                name: subcategoryName,
                notes: subcategoryNotes ?? null,
                allowGeometryAssociation: subcategoryAllowsGeometryAssociation,
              }}
              expanded={subcategoryExpanded}
              onExpandedChange={(nextExpanded) =>
                setSubcategoryExpanded(nextExpanded)
              }
            >
              <>{questionCard}</>
            </ResponseFormSubcategory>
          : <>{questionCard}</>}
        </ResponseFormCategory>
      </div>

      <div className="col flex flex-col gap-2">
        <h5 className="text-xl font-bold">
          Prévia de visualização de resultado
        </h5>
        <QuestionResponseRenderer
          question={previewQuestion}
          resolvedValue={resolvedValue}
          isPreview
        />
      </div>
    </div>
  );
};

export default QuestionCreationPreviewStep;
