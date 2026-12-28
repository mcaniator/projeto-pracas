"use client";

import FormManager from "@/components/form/formManager/formManager";
import { buildFormPreviewSubmission } from "@/components/form/formPreviewUtils";
import ResponseFormV2 from "@/components/ui/responseForm/responseFormV2";
import { useFormDriveFolderDraft } from "@/lib/hooks/useFormDriveFolderDraft";
import { useFetchCities } from "@/lib/serverFunctions/apiCalls/city";
import { useFetchFormStructure } from "@/lib/serverFunctions/apiCalls/form";
import {
  useCreateLocation,
  useFetchLocationFormSubmission,
  useUpdateLocation,
} from "@/lib/serverFunctions/apiCalls/location";
import { useFetchLocationCategories } from "@/lib/serverFunctions/apiCalls/locationCategory";
import { useFetchLocationTypes } from "@/lib/serverFunctions/apiCalls/locationType";
import { FetchCitiesResponse } from "@/lib/serverFunctions/queries/city";
import type { GetFormSubmissionDataResult } from "@/lib/serverFunctions/queries/formSubmission";
import { FetchLocationsResponse } from "@/lib/serverFunctions/queries/location";
import { FetchLocationCategoriesResponse } from "@/lib/serverFunctions/queries/locationCategory";
import { FetchLocationTypesResponse } from "@/lib/serverFunctions/queries/locationType";
import type {
  FormItemGeometry,
  ResponseFormGeometry,
  SerializedFormValues,
} from "@/lib/types/formSubmission/responseFormTypes";
import { getImageFromUrl } from "@/lib/utils/image";
import { LinearProgress, Step, StepLabel, Stepper } from "@mui/material";
import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconCheck,
} from "@tabler/icons-react";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";

import CDialog from "../../../../components/ui/dialog/cDialog";
import { ParkRegisterData } from "../../../../lib/types/parks/parkRegister";
import AddressStep from "./registerSteps/addressStep";
import BasicInfoStep from "./registerSteps/basicInfoStep";

export type LocationRegisterDialogRef = {
  reset: () => void;
};

const defaultParkData: ParkRegisterData = {
  locationId: null,
  name: null,
  popularName: null,
  firstStreet: null,
  secondStreet: null,
  thirdStreet: null,
  fourthStreet: null,
  cityId: null,
  state: "MG",
  notes: null,
  isPark: true,
  inactiveNotFound: false,
  creationYear: null,
  lastMaintenanceYear: null,
  legislation: null,
  usableArea: null,
  legalArea: null,
  incline: null,
  categoryId: null,
  typeId: null,
  narrowAdministrativeUnitId: null,
  intermediateAdministrativeUnitId: null,
  broadAdministrativeUnitId: null,
  mainImage: null,
  isPublic: false,
  formId: null,
};

const steps = ["", "", "", ""];

const LocationRegisterDialog = ({
  ref,
  open,
  location,
  locationId,
  featuresGeoJson,
  reloadLocations,
  reloadLocationCategories,
  reloadLocationTypes,
  reloadCities,
  onFullCreationClose,
  onCloseDialogOnly,
}: {
  ref: React.Ref<LocationRegisterDialogRef>;
  open: boolean;
  location?: FetchLocationsResponse["locations"][number] | null;
  locationId?: number;
  featuresGeoJson: string;
  reloadLocations: () => void;
  reloadLocationCategories: () => void;
  reloadLocationTypes: () => void;
  reloadCities: () => void;
  onFullCreationClose: () => void;
  onCloseDialogOnly: () => void;
}) => {
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);
  const [hasLoadedLocation, setHasLoadedLocation] = useState(false);
  const [hasEditedImage, setHasEditedImage] = useState(false);
  const [parkData, setParkData] = useState<ParkRegisterData>(defaultParkData);
  const [shouldReloadLocationCategories, setShouldReloadLocationCategories] =
    useState(false);
  const [shouldReloadLocationTypes, setShouldReloadLocationTypes] =
    useState(false);
  const [shouldReloadCities, setShouldReloadCities] = useState(false);
  const [locationCategories, setLocationCategories] = useState<
    FetchLocationCategoriesResponse["categories"]
  >([]);
  const [locationTypes, setLocationTypes] = useState<
    FetchLocationTypesResponse["types"]
  >([]);
  const [citiesOptions, setCitiesOptions] = useState<
    FetchCitiesResponse["cities"] | null
  >(null);
  const [adminUnitsSugestions, setAdminUnitsSugestions] = useState<{
    narrow: string[];
    intermediate: string[];
    broad: string[];
  }>({
    narrow: [],
    intermediate: [],
    broad: [],
  });
  const [formSubmission, setFormSubmission] =
    useState<GetFormSubmissionDataResult | null>(null);
  const draftLocationId = location?.id ?? locationId;
  const driveFolderDraft = useFormDriveFolderDraft(
    "location-" + (draftLocationId ?? "new") + "-form-" + parkData.formId,
    formSubmission?.driveFolderUrl ?? null,
    draftLocationId == null,
  );
  const serializedFormValuesRef = useRef<SerializedFormValues>({});
  const geometriesRef = useRef<ResponseFormGeometry[]>([]);
  const formItemGeometriesRef = useRef<FormItemGeometry[]>([]);

  const [fetchFormStructure, isLoadingFormStructure] = useFetchFormStructure({
    callbacks: {
      onSuccess: (response) => {
        const formStructure = response.data?.formStructure;
        const previewSubmission =
          formStructure ? buildFormPreviewSubmission({ formStructure }) : null;
        setFormSubmission(previewSubmission);
        serializedFormValuesRef.current =
          previewSubmission?.responsesFormValues ?? {};
        geometriesRef.current = previewSubmission?.geometries ?? [];
        formItemGeometriesRef.current =
          previewSubmission?.formItemGeometries ?? [];
      },
      onError: () => {
        setFormSubmission(null);
        serializedFormValuesRef.current = {};
        geometriesRef.current = [];
        formItemGeometriesRef.current = [];
      },
    },
  });
  const [fetchLocationFormSubmission, isLoadingLocationFormSubmission] =
    useFetchLocationFormSubmission({
      callbacks: {
        onSuccess: (response) => {
          setFormSubmission(response.data ?? null);
          serializedFormValuesRef.current =
            response.data?.responsesFormValues ?? {};
          geometriesRef.current = response.data?.geometries ?? [];
          formItemGeometriesRef.current =
            response.data?.formItemGeometries ?? [];
        },
        onError: () => {
          setFormSubmission(null);
          serializedFormValuesRef.current = {};
          geometriesRef.current = [];
          formItemGeometriesRef.current = [];
        },
      },
    });

  const reset = () => {
    driveFolderDraft.clear();
    setHasEditedImage(false);
    serializedFormValuesRef.current = {};
    geometriesRef.current = [];
    formItemGeometriesRef.current = [];
    if (!location) {
      setParkData(defaultParkData);
      setStep(1);
    }
  };
  useImperativeHandle(ref, () => ({
    reset,
  }));
  const handleClose = (isFullCreationClose: boolean) => {
    if (shouldReloadCities) {
      reloadCities();
      setShouldReloadCities(false);
    }
    if (shouldReloadLocationCategories) {
      reloadLocationCategories();
      setShouldReloadLocationCategories(false);
    }
    if (shouldReloadLocationTypes) {
      reloadLocationTypes();
      setShouldReloadLocationTypes(false);
    }

    if (isFullCreationClose) {
      {
        reset();
        onFullCreationClose();
      }
    } else {
      onCloseDialogOnly();
    }
  };

  useEffect(() => {
    //Load location data
    const load = async () => {
      if (location) {
        setIsLoadingLocation(true);
        const obj = {
          locationId: location.id,
          name: location.name,
          popularName: location.popularName,
          firstStreet: location.firstStreet,
          secondStreet: location.secondStreet,
          thirdStreet: location.thirdStreet,
          fourthStreet: location.fourthStreet,
          cityId: location.cityId,
          state: location.state,
          isPark: location.isPark,
          inactiveNotFound: location.inactiveNotFound,
          categoryId: location.categoryId,
          typeId: location.typeId,
          narrowAdministrativeUnitId: location.narrowAdministrativeUnitId,
          intermediateAdministrativeUnitId:
            location.intermediateAdministrativeUnitId,
          broadAdministrativeUnitId: location.broadAdministrativeUnitId,
          mainImage: null,
          isPublic: location.isPublic,
          formId: location.formId,
        } as ParkRegisterData;
        if (location.mainImage) {
          try {
            const image = await getImageFromUrl(location.mainImage);
            if (image !== null) {
              obj.mainImage = image;
            }
          } catch (e) {
            obj.mainImage = null;
          }
        }
        setParkData(obj);
        setIsLoadingLocation(false);
        setHasLoadedLocation(true);
      } else {
        setParkData(defaultParkData);
        setIsLoadingLocation(false);
        setHasLoadedLocation(true);
      }
    };
    if (!hasLoadedLocation && open) {
      void load();
    }
  }, [location, open, hasLoadedLocation]);

  useEffect(() => {
    setStep(1);
    setHasLoadedLocation(false);
  }, [location]);

  const [step, setStep] = useState(1);
  const [enableNextStep, setEnableNextStep] = useState(false);

  useEffect(() => {
    if (step === 3) {
      setEnableNextStep(true);
      return;
    }

    if (step === 4) {
      const isLoadingForm =
        isLoadingFormStructure || isLoadingLocationFormSubmission;
      setEnableNextStep(
        parkData.formId === null || (!isLoadingForm && formSubmission !== null),
      );
    }
  }, [
    formSubmission,
    isLoadingFormStructure,
    isLoadingLocationFormSubmission,
    parkData.formId,
    step,
  ]);

  useEffect(() => {
    setFormSubmission(null);
    serializedFormValuesRef.current = {};
    geometriesRef.current = [];
    formItemGeometriesRef.current = [];

    if (step !== 4 || parkData.formId === null) {
      return;
    }

    const formSubmissionId = location?.formSubmissionId;
    const hasExistingFormSubmission =
      formSubmissionId !== null &&
      formSubmissionId !== undefined &&
      location?.formId === parkData.formId;

    if (hasExistingFormSubmission) {
      void fetchLocationFormSubmission({
        params: {
          formSubmissionId,
        },
      });
      return;
    }

    void fetchFormStructure({
      params: {
        formId: parkData.formId,
      },
    });
  }, [
    fetchFormStructure,
    fetchLocationFormSubmission,
    location,
    parkData.formId,
    step,
  ]);

  const mutationCallbacks = {
    onSuccess() {
      reloadLocations();
      setStep(1);
      handleClose(true);
    },
  };
  const [createLocation, isCreatingLocation] = useCreateLocation({
    callbacks: mutationCallbacks,
  });
  const [updateLocation, isUpdatingLocation] = useUpdateLocation({
    callbacks: mutationCallbacks,
  });
  const isSavingLocation = isCreatingLocation || isUpdatingLocation;

  const submitLocationData = !location ? createLocation : updateLocation;

  const handleSubmit = () => {
    const formData = new FormData();
    Object.entries(parkData).forEach(([key, value]) => {
      if (key === "mainImage" && !hasEditedImage) {
        //Prevent sending current location mainImage.
        return;
      }
      if (value !== null && value !== "") {
        formData.append(key, value as string);
      }
    });

    const currentLocationId = locationId ?? parkData.locationId;
    if (currentLocationId !== null) {
      formData.append("locationId", currentLocationId.toString());
    }

    if (featuresGeoJson) {
      formData.append("featuresGeoJson", featuresGeoJson); // Inclui o GeoJSON no formulário
    }

    if (parkData.formId !== null) {
      formData.append("formId", parkData.formId.toString());
    }
    formData.append(
      "formSubmission",
      JSON.stringify({
        driveFolderUrl: driveFolderDraft.url,
        responses: serializedFormValuesRef.current,
        geometries: geometriesRef.current,
        formItemGeometries: formItemGeometriesRef.current,
      }),
    );

    if (hasEditedImage) {
      formData.append("hasEditedImage", "true");
    } else {
      formData.append("hasEditedImage", "false");
    }
    /*if (shapefile) {
        formData.append("file", shapefile.file); //Now shapefile should be used in map
      }*/
    void submitLocationData({
      data: formData,
      projectOptions: {
        loadingMessage: "Salvando...",
      },
    });
  };

  const [_fetchLocationCategories, loadingCategories] =
    useFetchLocationCategories({
      callbacks: {
        onSuccess: (response) => {
          setLocationCategories(response.data?.categories ?? []);
        },
      },
    });
  const [_fetchLocationTypes, loadingTypes] = useFetchLocationTypes({
    callbacks: {
      onSuccess: (response) => {
        setLocationTypes(response.data?.types ?? []);
      },
    },
  });

  const [_fetchCities, loadingCities] = useFetchCities({
    callbacks: {
      onSuccess(response) {
        setCitiesOptions(response.data?.cities ?? []);
        setAdminUnitsSugestions(
          response.data?.uniqueAdminstrativeUnitsTitles ?? {
            broad: [],
            intermediate: [],
            narrow: [],
          },
        );
      },
    },
  });

  const loadLocationCategories = useCallback(
    async ({ invalidateCache }: { invalidateCache?: boolean } = {}) => {
      await _fetchLocationCategories({
        requestOptions: {
          cache: invalidateCache ? "reload" : "default",
        },
      });
    },
    [_fetchLocationCategories],
  );

  const loadLocationTypes = useCallback(
    async ({ invalidateCache }: { invalidateCache?: boolean } = {}) => {
      await _fetchLocationTypes({
        requestOptions: {
          cache: invalidateCache ? "reload" : "default",
        },
      });
    },
    [_fetchLocationTypes],
  );

  const loadCitiesOptions = useCallback(
    async ({ invalidateCache }: { invalidateCache?: boolean } = {}) => {
      await _fetchCities({
        params: {
          state: parkData.state,
          includeAdminstrativeRegions: true,
          includeUniqueAdminstrativeUnitsTitles: true,
        },
        requestOptions: {
          cache: invalidateCache ? "reload" : "default",
        },
      });
    },
    [parkData.state, _fetchCities],
  );

  useEffect(() => {
    void loadLocationCategories();
  }, [loadLocationCategories]);

  useEffect(() => {
    void loadLocationTypes();
  }, [loadLocationTypes]);

  useEffect(() => {
    void loadCitiesOptions();
  }, [loadCitiesOptions]);

  const goToNextStep = () => {
    setEnableNextStep(false);
    setStep((prev) => prev + 1);
  };

  const goToPreviousStep = () => {
    setStep((prev) => prev - 1);
  };
  return (
    <CDialog
      title="Cadastro de praça"
      open={open}
      onClose={() => {
        handleClose(false);
      }}
      disableConfirmButton={!enableNextStep || isSavingLocation}
      confirmLoading={isSavingLocation}
      confirmChildren={
        step === steps.length ? <IconCheck /> : <IconArrowForwardUp />
      }
      onConfirm={step === steps.length ? handleSubmit : goToNextStep}
      cancelChildren={<IconArrowBackUp />}
      disableCancelButton={step === 1}
      onCancel={goToPreviousStep}
      fullScreen
    >
      <div className="flex h-full min-h-0 flex-col gap-1">
        <Stepper activeStep={step - 1} className="py-2">
          {steps.map((label, index) => (
            <Step key={index}>
              <StepLabel>{label}</StepLabel>
            </Step>
          ))}
        </Stepper>
        {isLoadingLocation && (
          <div className="flex w-full flex-col justify-center text-lg">
            <LinearProgress />
            Carregando informações da praça...
          </div>
        )}
        {step === 1 && (
          <BasicInfoStep
            parkData={parkData}
            locationCategories={locationCategories}
            locationTypes={locationTypes}
            loadingCategories={loadingCategories}
            loadingTypes={loadingTypes}
            reloadLocationCategories={() => {
              void loadLocationCategories({ invalidateCache: true });
            }}
            reloadLocationTypes={() => {
              void loadLocationTypes({ invalidateCache: true });
            }}
            setParkData={setParkData}
            setEnableNextStep={setEnableNextStep}
            activateReloadLocationCategoriesOnClose={() => {
              setShouldReloadLocationCategories(true);
            }}
            activateReloadLocationTypesOnClose={() => {
              setShouldReloadLocationTypes(true);
            }}
            onImageChange={() => {
              setHasEditedImage(true);
            }}
          />
        )}
        {step === 2 && (
          <AddressStep
            parkData={parkData}
            citiesOptions={citiesOptions}
            adminUnitsSugestions={adminUnitsSugestions}
            loadingCities={loadingCities}
            setParkData={setParkData}
            setEnableNextStep={setEnableNextStep}
            activateReloadCitiesOnClose={() => {
              setShouldReloadCities(true);
            }}
            reloadCitiesOptions={() => {
              void loadCitiesOptions({ invalidateCache: true });
            }}
          />
        )}
        {step === 3 && (
          <FormManager
            formUse="LOCATION"
            title="Formulário (opcional)"
            value={parkData.formId}
            onValueChange={(form) => {
              setParkData((previous) => ({
                ...previous,
                formId: form?.id ?? null,
              }));
            }}
          />
        )}
        {step === 4 && (
          <div className="flex min-h-0 flex-1 flex-col">
            {(isLoadingFormStructure || isLoadingLocationFormSubmission) && (
              <LinearProgress />
            )}
            {!isLoadingFormStructure &&
              !isLoadingLocationFormSubmission &&
              parkData.formId === null && (
                <p className="p-4 text-center">
                  Nenhum formulário foi selecionado para essa praça.
                </p>
              )}
            {!isLoadingFormStructure &&
              !isLoadingLocationFormSubmission &&
              parkData.formId !== null &&
              formSubmission && (
                <ResponseFormV2
                  formSubmission={formSubmission}
                  driveFolder={driveFolderDraft.control}
                  readOnly={false}
                  locationPolygonGeoJson={featuresGeoJson || null}
                  onValuesChange={({ serializedValues }) => {
                    serializedFormValuesRef.current = serializedValues;
                  }}
                  onGeometriesChange={({ geometries }) => {
                    geometriesRef.current = geometries;
                  }}
                  onFormItemGeometriesChange={({ formItemGeometries }) => {
                    formItemGeometriesRef.current = formItemGeometries;
                  }}
                />
              )}
          </div>
        )}
      </div>
    </CDialog>
  );
};

export default LocationRegisterDialog;
