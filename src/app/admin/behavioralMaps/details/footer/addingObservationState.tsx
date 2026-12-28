"use client";

import CButton from "@/components/ui/cButton";
import CCheckbox from "@/components/ui/cCheckbox";
import CCounterButtons from "@/components/ui/cCounterButtons";
import CDynamicIcon from "@/components/ui/dynamicIcon/cDynamicIcon";
import { dateTimeWithoutSecondsFormater } from "@/lib/formatters/dateFormatters";
import type { FetchBehavioralMapDetailsResponse } from "@/lib/serverFunctions/queries/behavioralMap";
import { IconArrowLeft, IconArrowRight, IconCheck } from "@tabler/icons-react";
import { useMemo, useState } from "react";

import type { BehavioralMapObservation } from "../observationState";

type Details = FetchBehavioralMapDetailsResponse["behavioralMapDetails"];
type ProtocolGroups =
  Details["behavioralMapSubmission"]["behavioralMapProtocolStructure"]["behavioralMapProtocolGroups"];

const AddingObservationState = ({
  groups,
  observedAt,
  onCancel,
  onSubmitObservation,
}: {
  groups: ProtocolGroups;
  observedAt: Date;
  onCancel: () => void;
  onSubmitObservation: (
    characteristics: BehavioralMapObservation["characteristics"],
    quantity: number,
  ) => void;
}) => {
  const [groupIndex, setGroupIndex] = useState(0);
  const [selectedCharacteristicsByGroup, setSelectedCharacteristicsByGroup] =
    useState<Record<number, BehavioralMapObservation["characteristics"]>>(
      {},
    );
  const [isQuantityStep, setIsQuantityStep] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const currentGroup = groups[groupIndex];
  const currentSelection =
    currentGroup ? (selectedCharacteristicsByGroup[currentGroup.id] ?? []) : [];
  const selectedCharacteristics = useMemo(
    () =>
      groups.flatMap((group) => selectedCharacteristicsByGroup[group.id] ?? []),
    [groups, selectedCharacteristicsByGroup],
  );

  const toggleCharacteristic = (
    personCharacteristicId: number,
    isSelected: boolean,
  ) => {
    if (!currentGroup) return;

    setSelectedCharacteristicsByGroup((current) => {
      const selected = current[currentGroup.id] ?? [];
      const characteristic = { personCharacteristicId };
      const next =
        currentGroup.personCharacteristicGroup.isTagGroup ?
          isSelected ? [...selected, characteristic]
          : selected.filter(
              (item) =>
                item.personCharacteristicId !== personCharacteristicId,
            )
        : [characteristic];

      return { ...current, [currentGroup.id]: next };
    });
  };

  const canAdvance =
    !!currentGroup?.personCharacteristicGroup.isTagGroup ||
    currentSelection.length > 0;

  const goBack = () => {
    if (isQuantityStep) {
      setIsQuantityStep(false);
      setGroupIndex(Math.max(groups.length - 1, 0));
    } else if (groupIndex > 0) {
      setGroupIndex((index) => index - 1);
    } else {
      onCancel();
    }
  };

  const advanceToNextGroup = () => {
    if (groupIndex < groups.length - 1) {
      setGroupIndex((index) => index + 1);
    } else {
      setIsQuantityStep(true);
    }
  };

  const goForward = () => {
    if (!canAdvance) return;
    advanceToNextGroup();
  };

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col overflow-auto p-3">
        <p className="mb-3 text-sm text-gray-600">
          Data/hora da observação:{" "}
          {dateTimeWithoutSecondsFormater.format(observedAt)}
        </p>
        {isQuantityStep ?
          <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <h2 className="text-lg font-semibold">Revise a observação</h2>
              <p className="text-sm text-gray-600">
                Confira antes de adicionar.
              </p>
            </div>

            <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_auto]">
              <div className="flex flex-col gap-1">
                {groups.map((group) => {
                  const selectedIds = new Set(
                    (selectedCharacteristicsByGroup[group.id] ?? []).map(
                      ({ personCharacteristicId }) => personCharacteristicId,
                    ),
                  );
                  const selectedGroupCharacteristics =
                    group.characteristics.filter(({ personCharacteristic }) =>
                      selectedIds.has(personCharacteristic.id),
                    );

                  return (
                    <div
                      key={group.id}
                      className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border border-gray-300 px-3 py-1.5"
                    >
                      <h3 className="shrink-0 font-medium">
                        {group.personCharacteristicGroup.title}
                      </h3>
                      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-x-3 gap-y-1">
                        {selectedGroupCharacteristics.length > 0 ?
                          selectedGroupCharacteristics.map(
                            ({ personCharacteristic }) => (
                              <span
                                key={personCharacteristic.id}
                                className="inline-flex items-center gap-1 text-sm"
                                style={{ color: personCharacteristic.color }}
                              >
                                <CDynamicIcon
                                  iconKey={personCharacteristic.iconKey}
                                />
                                {personCharacteristic.name}
                              </span>
                            ),
                          )
                        : <span className="text-sm text-gray-500">
                            Nenhuma característica selecionada
                          </span>
                        }
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-gray-300 p-4">
                <h3 className="text-center font-medium">
                  Quantidade de pessoas
                </h3>
                <CCounterButtons
                  count={quantity}
                  min={1}
                  onIncrement={() => setQuantity((value) => value + 1)}
                  onDecrement={() =>
                    setQuantity((value) => Math.max(1, value - 1))
                  }
                />
              </div>
            </div>
          </div>
        : currentGroup ?
          <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">
                {currentGroup.personCharacteristicGroup.title}
              </h2>
              <span className="shrink-0 text-sm text-gray-600">
                Grupo {groupIndex + 1} de {groups.length}
              </span>
            </div>

            {currentGroup.personCharacteristicGroup.isTagGroup && (
              <p className="text-sm text-gray-600">
                Selecione as características que se aplicam. Este grupo é
                opcional.
              </p>
            )}

            <div className="grid flex-1 auto-rows-fr grid-cols-2 gap-2 lg:flex-none lg:auto-rows-auto lg:grid-cols-4">
              {currentGroup.characteristics.map(({ personCharacteristic }) => {
                const characteristicId = personCharacteristic.id;
                const isSelected = currentSelection.some(
                  ({ personCharacteristicId }) =>
                    personCharacteristicId === characteristicId,
                );
                const color = personCharacteristic.color;

                return currentGroup.personCharacteristicGroup.isTagGroup ?
                    <div
                      key={characteristicId}
                      className="flex min-h-16 min-w-0 items-center rounded-lg border p-2"
                      style={{
                        borderColor: color,
                        backgroundColor: "#ffffff",
                      }}
                    >
                      <CCheckbox
                        checked={isSelected}
                        onChange={(event) =>
                          toggleCharacteristic(
                            characteristicId,
                            event.target.checked,
                          )
                        }
                        sx={{
                          color,
                          "&.Mui-checked": { color },
                        }}
                        formControlLabelSx={{
                          margin: 0,
                          width: "100%",
                          "& .MuiFormControlLabel-label": {
                            flex: 1,
                          },
                        }}
                        label={
                          <span
                            className="flex min-w-0 flex-1 items-center justify-center gap-2 text-center"
                            style={{ color }}
                          >
                            <span className="shrink-0">
                              <CDynamicIcon
                                iconKey={personCharacteristic.iconKey}
                              />
                            </span>
                            <span className="min-w-0 break-words">
                              {personCharacteristic.name}
                            </span>
                          </span>
                        }
                      />
                    </div>
                  : <CButton
                      key={characteristicId}
                      variant={isSelected ? "contained" : "outlined"}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        toggleCharacteristic(characteristicId, true);
                        advanceToNextGroup();
                      }}
                      className="min-h-16 w-full"
                      sx={{
                        width: "100%",
                        height: "100%",
                        justifyContent: "flex-start",
                        gap: 1.5,
                        px: 1.5,
                        textAlign: "left",
                        color: isSelected ? "common.white" : color,
                        ...(isSelected ?
                          {
                            backgroundColor: color,
                            "&:hover": {
                              backgroundColor: color,
                              filter: "brightness(0.9)",
                            },
                          }
                        : {
                            borderColor: color,
                            "&:hover": {
                              borderColor: color,
                              backgroundColor: `${color}14`,
                            },
                          }),
                      }}
                    >
                      <span className="shrink-0">
                        <CDynamicIcon iconKey={personCharacteristic.iconKey} />
                      </span>
                      <span className="min-w-0 whitespace-normal break-words text-left font-medium">
                        {personCharacteristic.name}
                      </span>
                    </CButton>;
              })}
            </div>
          </div>
        : <div className="flex h-full items-center justify-center text-center">
            Este protocolo não possui grupos de características.
          </div>
        }
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-gray-300 p-3">
        <CButton onClick={goBack}>
          <IconArrowLeft />
          {groupIndex === 0 && !isQuantityStep ? "Cancelar" : "Voltar"}
        </CButton>

        {isQuantityStep ?
          <CButton
            disabled={quantity < 1}
            onClick={() =>
              onSubmitObservation(selectedCharacteristics, quantity)
            }
          >
            <IconCheck />
            Adicionar
          </CButton>
        : <CButton disabled={!canAdvance} onClick={goForward}>
            Avançar
            <IconArrowRight />
          </CButton>
        }
      </div>
    </>
  );
};

export default AddingObservationState;
