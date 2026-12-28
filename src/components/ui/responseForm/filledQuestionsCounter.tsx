"use client";

import dayjs from "@/lib/dayjs";
import {
  type FormValues,
  isAttachmentResponseValue,
} from "@/lib/types/formSubmission/responseFormTypes";
import { Chip } from "@mui/material";
import { IconAlertTriangle, IconCheck } from "@tabler/icons-react";
import { type Control, useWatch } from "react-hook-form";

const isFilled = (value: FormValues[string] | undefined) => {
  if (isAttachmentResponseValue(value)) return value.uploaded;

  const normalizedValue = value === undefined ? null : value;

  return (
    normalizedValue != null &&
    normalizedValue !== "" &&
    (!(normalizedValue instanceof Array) || normalizedValue.length > 0) &&
    (!dayjs.isDayjs(normalizedValue) || normalizedValue.isValid())
  );
};

const FilledQuestionsCounter = ({
  control,
  totalQuestions,
}: {
  control: Control<FormValues, unknown, FormValues>;
  totalQuestions: number;
}) => {
  const filledCount = useWatch({
    control,
    compute: (values: FormValues) =>
      Object.values(values).filter(isFilled).length,
  });

  return (
    <Chip
      sx={{ width: "100%" }}
      label={`Campos preenchidos: ${filledCount} / ${totalQuestions}`}
      icon={
        filledCount < totalQuestions ? <IconAlertTriangle /> : <IconCheck />
      }
      color={filledCount < totalQuestions ? "warning" : "success"}
    />
  );
};

export default FilledQuestionsCounter;
