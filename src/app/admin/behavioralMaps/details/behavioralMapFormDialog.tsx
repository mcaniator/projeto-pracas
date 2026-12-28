"use client";

import CDialog from "@/components/ui/dialog/cDialog";
import ResponseFormV2, {
  type ResponseFormDriveFolder,
  type ResponseFormFormItemGeometriesChange,
  type ResponseFormGeometriesChange,
  type ResponseFormV2Handle,
  type ResponseFormValuesChange,
} from "@/components/ui/responseForm/responseFormV2";
import type { GetFormSubmissionDataResult } from "@/lib/serverFunctions/queries/formSubmission";
import type {
  FormItemGeometry,
  ResponseFormGeometry,
  SerializedFormValues,
} from "@/lib/types/formSubmission/responseFormTypes";
import { type Ref, useCallback, useEffect, useMemo, useRef } from "react";

const BehavioralMapFormDialog = ({
  open,
  responseFormRef,
  formSubmission,
  driveFolder,
  locationPolygonGeoJson,
  serializedFormValues,
  geometries,
  formItemGeometries,
  onDraftChange,
  onClose,
}: {
  open: boolean;
  responseFormRef: Ref<ResponseFormV2Handle>;
  formSubmission: GetFormSubmissionDataResult;
  driveFolder: ResponseFormDriveFolder;
  locationPolygonGeoJson: string | null;
  serializedFormValues: SerializedFormValues;
  geometries: ResponseFormGeometry[];
  formItemGeometries: FormItemGeometry[];
  onDraftChange: (
    serializedFormValues: SerializedFormValues,
    geometries: ResponseFormGeometry[],
    formItemGeometries: FormItemGeometry[],
  ) => void;
  onClose: (
    serializedFormValues: SerializedFormValues,
    geometries: ResponseFormGeometry[],
    formItemGeometries: FormItemGeometry[],
  ) => void;
}) => {
  const serializedFormValuesRef = useRef(serializedFormValues);
  const geometriesRef = useRef(geometries);
  const formItemGeometriesRef = useRef(formItemGeometries);
  const hasChangesRef = useRef(false);
  const onDraftChangeRef = useRef(onDraftChange);
  useEffect(() => {
    onDraftChangeRef.current = onDraftChange;
  }, [onDraftChange]);

  const scheduleFormDraftSave = useCallback(() => {
    hasChangesRef.current = true;
    onDraftChangeRef.current(
      { ...serializedFormValuesRef.current },
      geometriesRef.current,
      formItemGeometriesRef.current,
    );
  }, []);

  const formSubmissionData = useMemo(
    () => ({
      ...formSubmission,
      responsesFormValues: serializedFormValues,
      geometries,
      formItemGeometries,
    }),
    [formSubmission, serializedFormValues, geometries, formItemGeometries],
  );

  const handleValuesChange = useCallback(
    ({ serializedValues, source }: ResponseFormValuesChange) => {
      serializedFormValuesRef.current = serializedValues;
      if (source === "user") scheduleFormDraftSave();
    },
    [scheduleFormDraftSave],
  );
  const handleGeometriesChange = useCallback(
    ({
      geometries: updatedGeometries,
      source,
    }: ResponseFormGeometriesChange) => {
      geometriesRef.current = updatedGeometries;
      if (source === "user") scheduleFormDraftSave();
    },
    [scheduleFormDraftSave],
  );
  const handleFormItemGeometriesChange = useCallback(
    ({
      formItemGeometries: updatedFormItemGeometries,
      source,
    }: ResponseFormFormItemGeometriesChange) => {
      formItemGeometriesRef.current = updatedFormItemGeometries;
      if (source === "user") scheduleFormDraftSave();
    },
    [scheduleFormDraftSave],
  );
  const handleClose = useCallback(() => {
    if (hasChangesRef.current) {
      onClose(
        { ...serializedFormValuesRef.current },
        geometriesRef.current,
        formItemGeometriesRef.current,
      );
      hasChangesRef.current = false;
    } else {
      onClose(serializedFormValues, geometries, formItemGeometries);
    }
  }, [formItemGeometries, geometries, onClose, serializedFormValues]);

  return (
    <CDialog
      open={open}
      fullScreen
      keepMounted
      title="Formulário"
      disableDialogActions
      onClose={handleClose}
    >
      <ResponseFormV2
        ref={responseFormRef}
        formSubmission={formSubmissionData}
        driveFolder={driveFolder}
        readOnly={false}
        locationPolygonGeoJson={locationPolygonGeoJson}
        onValuesChange={handleValuesChange}
        onGeometriesChange={handleGeometriesChange}
        onFormItemGeometriesChange={handleFormItemGeometriesChange}
      />
    </CDialog>
  );
};

export default BehavioralMapFormDialog;
