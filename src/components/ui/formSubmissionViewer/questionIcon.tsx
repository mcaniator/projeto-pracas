import CIconChip from "@/components/ui/cIconChip";
import CDynamicIcon from "@/components/ui/dynamicIcon/cDynamicIcon";
import type { FormSubmissionQuestionItem } from "@/lib/serverFunctions/queries/formSubmission";
import { Box } from "@mui/material";

import GeometryIndicator from "./geometryIndicator";

export type QuestionIconGeometryProps = {
  hasGeometries?: boolean;
  onMapChipClick?: () => void;
};

const QuestionIcon = ({
  question,
  hasValue,
  hasGeometries = false,
  onMapChipClick,
}: {
  question: FormSubmissionQuestionItem;
  hasValue: boolean;
} & QuestionIconGeometryProps) => {
  return (
    <div className="inline-flex items-start">
      <GeometryIndicator
        title={question.name}
        hasGeometries={hasGeometries}
        onMapChipClick={onMapChipClick}
        overlay
      />
      <Box sx={{ marginLeft: hasGeometries ? "0px" : "18px" }}>
        <CIconChip
          icon={<CDynamicIcon iconKey={question.iconKey} />}
          tooltip={question.name}
          variant={hasValue ? "emphasis" : "disabled"}
        />
      </Box>
    </div>
  );
};

export default QuestionIcon;
