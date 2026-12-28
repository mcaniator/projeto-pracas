"use client";

import type { ResponseGeometry } from "@/lib/types/formSubmission/responseFormTypes";
import { Chip } from "@mui/material";
import { IconMap } from "@tabler/icons-react";
import { useState } from "react";

import FormSubmissionGeometryDialog from "./geometryDialog";

const GeometryIndicator = ({
  title,
  geometries = [],
  locationPolygonGeoJson = null,
  hasGeometries = geometries.length > 0,
  onMapChipClick,
  overlay = false,
}: {
  title: string;
  geometries?: ResponseGeometry[];
  locationPolygonGeoJson?: string | null;
  hasGeometries?: boolean;
  onMapChipClick?: () => void;
  overlay?: boolean;
}) => {
  const [open, setOpen] = useState(false);

  if (!hasGeometries) return null;

  return (
    <>
      <Chip
        aria-label={`Visualizar geometrias de ${title}`}
        label={<IconMap size={12} />}
        size="small"
        color="warning"
        onClick={(event) => {
          event.stopPropagation();
          if (onMapChipClick) {
            onMapChipClick();
          } else {
            setOpen(true);
          }
        }}
        sx={{
          ...(overlay ?
            {
              marginRight: "-6px",
              marginTop: "-4px",
              zIndex: 1,
            }
          : {}),
          height: 20,
          width: 24,
          "& .MuiChip-labelSmall": { px: "6px" },
        }}
      />
      {!onMapChipClick && geometries.length > 0 && (
        <FormSubmissionGeometryDialog
          open={open}
          onClose={() => setOpen(false)}
          title={title}
          geometries={geometries}
          locationPolygonGeoJson={locationPolygonGeoJson}
        />
      )}
    </>
  );
};

export default GeometryIndicator;
