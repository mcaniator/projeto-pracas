import CAccordion from "@/components/ui/accordion/CAccordion";
import CAccordionDetails from "@/components/ui/accordion/CAccordionDetails";
import CAccordionSummary from "@/components/ui/accordion/CAccordionSummary";
import CIconChip from "@/components/ui/cIconChip";
import CNotesChip from "@/components/ui/question/cNotesChip";
import type { FormSubmissionSubcategoryItem } from "@/lib/serverFunctions/queries/formSubmission";
import { Box } from "@mui/material";
import { IconMap } from "@tabler/icons-react";
import type { ReactNode } from "react";

const ResponseFormSubcategory = ({
  subcategory,
  expanded,
  onExpandedChange,
  actions,
  children,
}: {
  subcategory: Pick<
    FormSubmissionSubcategoryItem,
    "name" | "notes" | "allowGeometryAssociation"
  >;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  actions?: ReactNode;
  children: ReactNode;
}) => {
  return (
    <Box
      sx={{
        padding: "6px",
        border: 1,
        borderColor: "primary.main",
        borderRadius: 1,
      }}
    >
      <CAccordion
        expanded={expanded}
        onChange={(_, nextExpanded) => onExpandedChange?.(nextExpanded)}
        slotProps={{
          transition: {
            unmountOnExit: true,
          },
        }}
      >
        <CAccordionSummary>
          <div className="flex flex-row items-center gap-1">
            <CNotesChip notes={subcategory.notes} />
            {subcategory.name}
            {subcategory.allowGeometryAssociation && (
              <CIconChip
                icon={<IconMap size={18} />}
                tooltip="Permite associar geometria no preenchimento"
                size={28}
              />
            )}
          </div>
        </CAccordionSummary>
        <CAccordionDetails>
          <div className="flex flex-col gap-3">
            {actions}
            {children}
          </div>
        </CAccordionDetails>
      </CAccordion>
    </Box>
  );
};

export default ResponseFormSubcategory;
