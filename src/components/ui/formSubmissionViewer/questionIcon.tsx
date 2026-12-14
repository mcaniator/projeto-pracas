import CIconChip from "@/components/ui/cIconChip";
import CDynamicIcon from "@/components/ui/dynamicIcon/cDynamicIcon";
import type { FormSubmissionQuestionItem } from "@/lib/serverFunctions/queries/formSubmission";
import { Box, Chip } from "@mui/material";
import { IconExternalLink, IconMap } from "@tabler/icons-react";

export type QuestionIconGeometryProps = {
  hasGeometries?: boolean;
  onMapChipClick?: () => void;
};

const actionChipSx = {
  marginTop: "-4px",
  height: 20,
  width: 24,
  zIndex: 1,
  "& .MuiChip-labelSmall": { px: "6px" },
};

const QuestionIcon = ({
  question,
  hasValue,
  attachmentUrl,
  hasGeometries = false,
  onMapChipClick,
}: {
  question: FormSubmissionQuestionItem;
  hasValue: boolean;
  attachmentUrl?: string;
} & QuestionIconGeometryProps) => {
  return (
    <div className="inline-flex items-start">
      {hasGeometries && (
        <Chip
          aria-label={`Visualizar geometrias de ${question.name}`}
          label={<IconMap size={12} />}
          size="small"
          color="warning"
          onClick={(event) => {
            event.stopPropagation();
            onMapChipClick?.();
          }}
          sx={{ ...actionChipSx, marginRight: "-6px" }}
        />
      )}
      <Box sx={{ marginLeft: hasGeometries ? "0px" : "18px" }}>
        <CIconChip
          icon={<CDynamicIcon iconKey={question.iconKey} />}
          tooltip={question.name}
          variant={hasValue ? "emphasis" : "disabled"}
        />
      </Box>
      {attachmentUrl && (
        <Chip
          component="a"
          href={attachmentUrl}
          target="_blank"
          rel="noopener noreferrer"
          clickable
          aria-label={`Abrir link da pasta de ${question.name}`}
          label={<IconExternalLink size={12} />}
          size="small"
          color="warning"
          onClick={(event) => event.stopPropagation()}
          sx={{ ...actionChipSx, marginLeft: "-6px" }}
        />
      )}
    </div>
  );
};

export default QuestionIcon;
