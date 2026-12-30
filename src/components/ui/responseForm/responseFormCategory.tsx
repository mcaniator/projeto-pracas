import CAccordion from "@/components/ui/accordion/CAccordion";
import CAccordionDetails from "@/components/ui/accordion/CAccordionDetails";
import CAccordionSummary from "@/components/ui/accordion/CAccordionSummary";
import CIconChip from "@/components/ui/cIconChip";
import type { FormSubmissionCategoryItem } from "@/lib/serverFunctions/queries/formSubmission";
import { IconMap } from "@tabler/icons-react";
import type { ReactNode } from "react";

const ResponseFormCategory = ({
  category,
  expanded,
  onExpandedChange,
  actions,
  children,
}: {
  category: Pick<
    FormSubmissionCategoryItem,
    "name" | "notes" | "allowGeometryAssociation"
  >;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  actions?: ReactNode;
  children: ReactNode;
}) => {
  return (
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
        <div className="flex flex-col gap-1">
          <div className="flex flex-row items-center gap-1">
            {category.name}
            {category.allowGeometryAssociation && (
              <CIconChip
                icon={<IconMap size={18} />}
                tooltip="Permite associar geometria no preenchimento"
                size={28}
              />
            )}
          </div>
          {category.notes && (
            <p className="text-sm text-gray-700 text-justify">
              {category.notes}
            </p>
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
  );
};

export default ResponseFormCategory;
