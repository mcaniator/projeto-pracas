"use client";

import BehavioralMapProtocols from "@/app/admin/protocols/behavioralMaps/behavioralMapProtocols";
import TallyProtocols from "@/app/admin/protocols/tallys/tallyProtocols";
import FormManager from "@/components/form/formManager/formManager";
import CAdminHeader from "@/components/ui/cAdminHeader";
import CTabs from "@/components/ui/cTabs";
import {
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Tab,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { IconClipboard } from "@tabler/icons-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

type ProtocolType = "FORMS" | "TALLYS" | "BEHAVIORAL_MAPS" | "LOCATION";

const protocolTypeOptions: { id: ProtocolType; label: string }[] = [
  { id: "FORMS", label: "Avaliações físicas" },
  { id: "LOCATION", label: "Cadastro de Praças" },
  { id: "TALLYS", label: "Contagens" },
  { id: "BEHAVIORAL_MAPS", label: "Mapas comportamentais" },
];

const protocolTypeByQueryParam = {
  form: "FORMS",
  tally: "TALLYS",
  behavioralMap: "BEHAVIORAL_MAPS",
  location: "LOCATION",
} as const satisfies Record<string, ProtocolType>;

const queryParamByProtocolType: Record<ProtocolType, string> = {
  FORMS: "form",
  TALLYS: "tally",
  BEHAVIORAL_MAPS: "behavioralMap",
  LOCATION: "location",
};

const ProtocolsClient = () => {
  const theme = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isSmallScreen = useMediaQuery(theme.breakpoints.down("sm"));
  const initialProtocolType =
    protocolTypeByQueryParam[
      searchParams.get("type") as keyof typeof protocolTypeByQueryParam
    ] ?? "FORMS";
  const [protocolType, setProtocolType] =
    useState<ProtocolType>(initialProtocolType);
  const [visitedProtocolTypes, setVisitedProtocolTypes] = useState<
    Set<ProtocolType>
  >(() => new Set([initialProtocolType]));

  const selectProtocolType = (nextProtocolType: ProtocolType) => {
    setProtocolType(nextProtocolType);
    const nextSearchParams = new URLSearchParams(searchParams.toString());
    nextSearchParams.set("type", queryParamByProtocolType[nextProtocolType]);
    router.replace(`${pathname}?${nextSearchParams.toString()}`, {
      scroll: false,
    });

    setVisitedProtocolTypes((currentTypes) => {
      if (currentTypes.has(nextProtocolType)) return currentTypes;

      return new Set(currentTypes).add(nextProtocolType);
    });
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-1 overflow-auto bg-white p-2 text-black">
      <CAdminHeader titleIcon={<IconClipboard />} title="Protocolos" />

      {isSmallScreen ?
        <FormControl fullWidth size="small">
          <InputLabel id="protocol-type-label">Tipo de protocolo</InputLabel>
          <Select
            labelId="protocol-type-label"
            value={protocolType}
            label="Tipo de protocolo"
            onChange={(event) =>
              selectProtocolType(event.target.value as ProtocolType)
            }
          >
            {protocolTypeOptions.map((option) => (
              <MenuItem key={option.id} value={option.id}>
                {option.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      : <CTabs
          value={protocolType}
          onChange={(_, value: ProtocolType) => selectProtocolType(value)}
          aria-label="Tipo de protocolo"
          centered
        >
          {protocolTypeOptions.map((option) => (
            <Tab key={option.id} value={option.id} label={option.label} />
          ))}
        </CTabs>
      }

      {visitedProtocolTypes.has("FORMS") && (
        <div
          className={
            protocolType === "FORMS" ? "flex min-h-0 flex-1 flex-col" : "hidden"
          }
        >
          <FormManager
            formUse="ASSESSMENT"
            title="Avaliações físicas"
            formEditorRoute="/admin/protocols/forms/edit"
          />
        </div>
      )}
      {visitedProtocolTypes.has("LOCATION") && (
        <div
          className={
            protocolType === "LOCATION" ?
              "flex min-h-0 flex-1 flex-col"
            : "hidden"
          }
        >
          <FormManager
            formUse="LOCATION"
            title="Cadastro de Praças"
            formEditorRoute="/admin/protocols/locationForms/edit"
          />
        </div>
      )}
      {visitedProtocolTypes.has("TALLYS") && (
        <div className={protocolType === "TALLYS" ? undefined : "hidden"}>
          <TallyProtocols />
        </div>
      )}
      {visitedProtocolTypes.has("BEHAVIORAL_MAPS") && (
        <div
          className={protocolType === "BEHAVIORAL_MAPS" ? undefined : "hidden"}
        >
          <BehavioralMapProtocols />
        </div>
      )}
    </div>
  );
};

export default ProtocolsClient;
