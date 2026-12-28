"use client";

import AssessmentCreationDialog from "@/app/admin/assessments/assessmentCreation/assessmentCreationDialog";
import AssessmentsExportDialog from "@/app/admin/assessments/assessmentsExportDialog";
import {
  fetchAssessmentDraftIds,
  fetchAssessmentResponsesDraft,
} from "@/app/admin/assessments/details/responseFormUtil";
import {
  fetchAdminSQLiteAssessments,
  fetchAdminSQLiteHasAssessments,
} from "@/lib/capacitor/sqlite/adminSQLiteDb/queries/assessment";
import {
  useFetchAssessmentUsers,
  useFetchAssessments,
} from "@/lib/serverFunctions/apiCalls/assessment";
import { useFetchForms } from "@/lib/serverFunctions/apiCalls/form";
import type { FetchAssessmentUsersResponse } from "@/lib/serverFunctions/queries/assessment";
import type { FetchFormsResponse } from "@/lib/serverFunctions/queries/form";
import {
  IconFilter,
  IconListCheck,
  IconPlus,
  IconTableExport,
} from "@tabler/icons-react";
import { useRouter } from "next-nprogress-bar";
import { useSearchParams } from "next/navigation";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import CAdminHeader from "../../../components/ui/cAdminHeader";
import CButton from "../../../components/ui/cButton";
import type { FetchAssessmentsResponse } from "../../../lib/serverFunctions/queries/assessment";
import AssessmentsFilterSidebar from "./assessmentsFilterSidebar";
import AssessmentsList from "./assessmentsList";

const ASSESSMENTS_PER_PAGE = 100;

export type AssessmentsFilterType =
  | "LOCATION_ID"
  | "FORM_ID"
  | "START_DATE"
  | "END_DATE"
  | "USER_ID"
  | "BROAD_UNIT_ID"
  | "INTERMEDIATE_UNIT_ID"
  | "NARROW_UNIT_ID"
  | "CITY_ID"
  | "FINALIZATION_STATUS";

export type AssessmentWithSyncStatus =
  FetchAssessmentsResponse["assessments"][number] & {
    hasPendingSaveFromDraft: boolean;
  };

const AssessmentsClient = () => {
  const router = useRouter();
  const pathname = usePathname();
  const [params] = useState(useSearchParams());
  const [isMobileView, setIsMobileView] = useState<boolean>(true);
  const [hasSQLiteAssessments, setHasSQLiteAssessments] = useState(false);
  const unsavedAssessmentIdsPromiseRef = useRef<Promise<Set<number>> | null>(
    null,
  );
  const nextPageRef = useRef(1);
  const isLoadingMoreRef = useRef(false);
  const hasMoreAssessmentsRef = useRef(false);
  const lastQueryVersionRef = useRef(0); // Detects when the query params have changed. This is used to prevent a previous query from being used after a new fetch is called.
  const [assessments, setAssessments] = useState<AssessmentWithSyncStatus[]>(
    [],
  );
  const [isLoadingMore, setIsLoadingMore] = useState(true);

  const [openAssessmentCreationDialog, setOpenAssessmentCreationDialog] =
    useState(false);
  const [openAssessmentExportDialog, setOpenAssessmentExportDialog] =
    useState(false);
  const [openFiltersDialog, setOpenFiltersDialog] = useState(false);
  const [forms, setForms] = useState<FetchFormsResponse["forms"]>([]);
  const [users, setUsers] = useState<FetchAssessmentUsersResponse["users"]>([]);
  const [fetchForms, loadingForms] = useFetchForms({
    callbacks: {
      onSuccess: ({ data }) => {
        if (data) {
          setForms(data.forms);
        }
      },
    },
  });
  const [_fetchAssessments] = useFetchAssessments();
  const [fetchAssessmentUsers, loadingUsers] = useFetchAssessmentUsers({
    callbacks: {
      onSuccess: ({ data }) => {
        if (data) {
          setUsers(data.users);
        }
      },
    },
  });
  //Filters
  const [locationId, setLocationId] = useState<number | undefined>(undefined);
  const [formId, setFormId] = useState<number>();
  const [startDate, setStartDate] = useState<Date>();
  const [endDate, setEndDate] = useState<Date>();
  const [userId, setUserId] = useState<string>();
  const [cityId, setCityId] = useState<number>();
  const [broadUnitId, setBroadUnitId] = useState<number>();
  const [intermediateUnitId, setIntermediateUnitId] = useState<number>();
  const [narrowUnitId, setNarrowUnitId] = useState<number>();
  const [finalizationStatus, setFinalizationStatus] = useState<number>();

  const onNoCitiesFound = useCallback(() => {
    isLoadingMoreRef.current = false;
    setIsLoadingMore(false);
  }, []);

  const getUnsavedAssessmentIds = useCallback(async () => {
    // Drafts are fetched only when the page loads. They are not fetched again when the filters are changed.
    if (!unsavedAssessmentIdsPromiseRef.current) {
      unsavedAssessmentIdsPromiseRef.current = fetchAssessmentDraftIds();
    }

    return unsavedAssessmentIdsPromiseRef.current;
  }, []);

  const formatAssessmentsWithUnsavedFilling = useCallback(
    async (assessments: FetchAssessmentsResponse["assessments"]) => {
      const unsavedAssessmentIds = await getUnsavedAssessmentIds();
      return assessments.map(async (assessment) => {
        if (unsavedAssessmentIds.has(assessment.id)) {
          //If the assessment has unsynced filling, we need to fetch some metadata from draft and insert the local unsynced data into the assessment
          const localAssessment = await fetchAssessmentResponsesDraft(
            assessment.id,
          );
          if (!localAssessment) {
            //This should never happen
            return {
              ...assessment,
              hasPendingSaveFromDraft: false,
            };
          }

          return {
            ...assessment,
            startDate: localAssessment.startDate,
            endDate: localAssessment.endDate,
            isFinalized: localAssessment.isFinalized,
            hasPendingSaveFromDraft: true,
          };
        } else {
          return {
            ...assessment,
            hasPendingSaveFromDraft: false,
          };
        }
      });
    },
    [getUnsavedAssessmentIds],
  );

  const handleFilterChange = ({
    type,
    newValue,
  }: {
    type: AssessmentsFilterType;
    newValue: string | number | Date | null;
  }) => {
    if (newValue === null) {
      switch (type) {
        case "LOCATION_ID":
          setLocationId(undefined);
          break;
        case "FORM_ID":
          setFormId(undefined);
          break;
        case "USER_ID":
          setUserId(undefined);
          break;
        case "START_DATE":
          setStartDate(undefined);
          break;
        case "END_DATE":
          setEndDate(undefined);
          break;
        case "CITY_ID":
          setCityId(undefined);
          break;
        case "BROAD_UNIT_ID":
          setBroadUnitId(undefined);
          break;
        case "INTERMEDIATE_UNIT_ID":
          setIntermediateUnitId(undefined);
          break;
        case "NARROW_UNIT_ID":
          setNarrowUnitId(undefined);
          break;
        case "FINALIZATION_STATUS":
          setFinalizationStatus(undefined);
          break;
      }
    } else if (typeof newValue === "string") {
      switch (type) {
        case "USER_ID":
          setUserId(newValue);
          break;
      }
    } else if (typeof newValue === "number") {
      switch (type) {
        case "LOCATION_ID":
          setLocationId(newValue);
          break;
        case "FORM_ID":
          setFormId(newValue);
          break;
        case "CITY_ID":
          setCityId(newValue);
          break;
        case "BROAD_UNIT_ID":
          setBroadUnitId(newValue);
          break;
        case "INTERMEDIATE_UNIT_ID":
          setIntermediateUnitId(newValue);
          break;
        case "NARROW_UNIT_ID":
          setNarrowUnitId(newValue);
          break;
        case "FINALIZATION_STATUS":
          setFinalizationStatus(newValue);
          break;
      }
    } else if (newValue instanceof Date) {
      switch (type) {
        case "START_DATE":
          setStartDate(newValue);
          break;
        case "END_DATE":
          setEndDate(newValue);
          break;
      }
    }
  };

  const handleVisibilityChange = useCallback(
    (id: number, isPublic: boolean) => {
      setAssessments((currentAssessments) => {
        return currentAssessments.map((assessment) => {
          if (assessment.id === id) {
            return { ...assessment, isPublic };
          }
          return assessment;
        });
      });
    },
    [],
  );

  const fetchAssessments = useCallback(
    async (page: number) => {
      const append = page > 1;
      if (!append) {
        lastQueryVersionRef.current++;
        setAssessments([]);
      }
      const queryVersion = lastQueryVersionRef.current;

      if (
        !locationId &&
        !formId &&
        !userId &&
        !startDate &&
        !endDate &&
        !cityId &&
        !broadUnitId &&
        !intermediateUnitId &&
        !narrowUnitId &&
        !finalizationStatus
      ) {
        // The initial state for all filters is null/undefined, so we avoid fetching data when there's no filter applied.
        setAssessments([]);
        hasMoreAssessmentsRef.current = false;
        isLoadingMoreRef.current = false;
        // Here we do not set isLoadingMore to false, because we want to keep the loading indicator visible while the cities options are being fetched.
        return;
      }

      if (startDate) {
        if (Number.isNaN(startDate.getTime())) {
          hasMoreAssessmentsRef.current = false;
          isLoadingMoreRef.current = false;
          setIsLoadingMore(false);
          return;
        }
      }
      if (endDate) {
        if (Number.isNaN(endDate.getTime())) {
          hasMoreAssessmentsRef.current = false;
          isLoadingMoreRef.current = false;
          setIsLoadingMore(false);
          return;
        }
      }

      if (append && isLoadingMoreRef.current) {
        return;
      }

      isLoadingMoreRef.current = true;
      setIsLoadingMore(true);
      if (!append) {
        nextPageRef.current = 1;
        hasMoreAssessmentsRef.current = false;
      }

      try {
        let fetchedAssessments: FetchAssessmentsResponse["assessments"] = [];
        let hasMore = false;
        const hasSQLiteAssessmentsResponse =
          await fetchAdminSQLiteHasAssessments({});
        if (hasSQLiteAssessmentsResponse.data?.hasAssessments) {
          // If there are SQLite assessments, we cannot show server assessments until they are synced
          setHasSQLiteAssessments(true);
          const offlineResponse = await fetchAdminSQLiteAssessments({
            params: {
              page,
              itemsPerPage: ASSESSMENTS_PER_PAGE,
            },
          });
          fetchedAssessments = offlineResponse.data?.assessments ?? [];
          hasMore = offlineResponse.data?.hasMore ?? false;
        } else {
          setHasSQLiteAssessments(false);
          const response = await _fetchAssessments({
            params: {
              locationId,
              formId,
              startDate,
              endDate,
              userId,
              cityId,
              broadUnitId,
              intermediateUnitId,
              narrowUnitId,
              finalizationStatus,
              page,
              itemsPerPage: ASSESSMENTS_PER_PAGE,
            },
          });
          fetchedAssessments = response.data?.assessments ?? [];
          hasMore = response.data?.hasMore ?? false;
        }

        const formattedAssessmentsPromises =
          await formatAssessmentsWithUnsavedFilling(fetchedAssessments);
        const formattedAssessments = await Promise.all(
          formattedAssessmentsPromises,
        );
        if (queryVersion !== lastQueryVersionRef.current) {
          return;
        }

        setAssessments((currentAssessments) => {
          if (!append) {
            return formattedAssessments;
          }

          const currentAssessmentIds = new Set(
            currentAssessments.map((assessment) => assessment.id),
          );
          return [
            ...currentAssessments,
            ...formattedAssessments.filter(
              (assessment) => !currentAssessmentIds.has(assessment.id),
            ),
          ];
        });
        hasMoreAssessmentsRef.current = hasMore;
        nextPageRef.current = page + 1;
      } finally {
        if (queryVersion === lastQueryVersionRef.current) {
          isLoadingMoreRef.current = false;
          setIsLoadingMore(false);
        }
      }
    },
    [
      _fetchAssessments,
      formatAssessmentsWithUnsavedFilling,
      locationId,
      formId,
      startDate,
      endDate,
      userId,
      cityId,
      broadUnitId,
      intermediateUnitId,
      narrowUnitId,
      finalizationStatus,
    ],
  );

  const loadMoreAssessments = useCallback(() => {
    if (!hasMoreAssessmentsRef.current || isLoadingMoreRef.current) {
      return;
    }

    void fetchAssessments(nextPageRef.current);
  }, [fetchAssessments]);

  useEffect(() => {
    // This is executed only when the component mounts.
    void fetchForms({
      params: { formUse: "ASSESSMENT", finalizedOnly: true },
    });
    void fetchAssessmentUsers({});
  }, [fetchAssessmentUsers, fetchForms]);

  useEffect(() => {
    // This is executed after every filter change.
    const fetch = async () => {
      await fetchAssessments(1);
    };
    void fetch();
  }, [fetchAssessments]);

  useEffect(() => {
    const handleResize = () => {
      const isMobileView = window.innerWidth < 1000;
      if (!isMobileView) setOpenFiltersDialog(false);
      setIsMobileView(isMobileView);
    };

    window.addEventListener("resize", handleResize);
    handleResize();
    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  useEffect(() => {
    router.replace(pathname);
  }, [pathname, router]);

  const totalFilters = useMemo(() => {
    let total = 0;
    if (locationId) total++;
    if (formId) total++;
    if (startDate) total++;
    if (endDate) total++;
    if (userId) total++;
    if (cityId) total++;
    if (broadUnitId) total++;
    if (intermediateUnitId) total++;
    if (narrowUnitId) total++;
    return total + 1; // +1 for the state filter always being on
  }, [
    locationId,
    formId,
    startDate,
    endDate,
    userId,
    cityId,
    broadUnitId,
    intermediateUnitId,
    narrowUnitId,
  ]);

  return (
    <div className="flex h-full flex-col overflow-auto bg-white p-2 text-black">
      <CAdminHeader
        titleIcon={<IconListCheck />}
        title="Avaliações físicas"
        append={
          <div className="flex items-center gap-2">
            {isMobileView && !hasSQLiteAssessments && (
              <CButton
                square={isMobileView}
                enableTopLeftChip
                topLeftChipLabel={totalFilters}
                onClick={() => setOpenFiltersDialog(true)}
              >
                <IconFilter />
              </CButton>
            )}

            <CButton
              square={isMobileView}
              onClick={() => setOpenAssessmentExportDialog(true)}
            >
              <IconTableExport />
              {isMobileView ? "" : "Exportar"}
            </CButton>

            <CButton
              square={isMobileView}
              onClick={() => setOpenAssessmentCreationDialog(true)}
            >
              <IconPlus />
              {isMobileView ? "" : "Criar"}
            </CButton>
          </div>
        }
      />
      <div className="flex h-full overflow-auto">
        <div
          className={`${isMobileView ? "basis-full" : "basis-3/5"} overflow-auto`}
        >
          <AssessmentsList
            assessments={assessments}
            hasSQLiteAssessments={hasSQLiteAssessments}
            handleVisibilityChange={handleVisibilityChange}
            isLoadingMore={isLoadingMore}
            onNearScrollEnd={loadMoreAssessments}
            fetchAssessments={() => {
              void fetchAssessments(1);
            }}
          />
        </div>

        <AssessmentsFilterSidebar
          openDialog={openFiltersDialog}
          isDialog={isMobileView}
          isLoading={loadingForms || loadingUsers}
          onNoCitiesFound={onNoCitiesFound}
          onCloseDialog={() => setOpenFiltersDialog(false)}
          defaultLocationId={
            params.get("locationId") ?
              Number(params.get("locationId"))
            : undefined
          }
          selectedLocationId={locationId}
          forms={forms}
          users={users}
          hasSQLiteAssessments={hasSQLiteAssessments}
          handleFilterChange={handleFilterChange}
        />
      </div>
      <AssessmentCreationDialog
        open={openAssessmentCreationDialog}
        onClose={() => {
          setOpenAssessmentCreationDialog(false);
        }}
      />
      <AssessmentsExportDialog
        open={openAssessmentExportDialog}
        onClose={() => setOpenAssessmentExportDialog(false)}
        forms={forms}
        users={users}
        isLoading={loadingForms || loadingUsers}
      />
    </div>
  );
};

export default AssessmentsClient;
