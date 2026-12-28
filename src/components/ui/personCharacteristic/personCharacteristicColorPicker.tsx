"use client";

import { Popover } from "@mui/material";
import { IconPencil } from "@tabler/icons-react";
import {
  matchIsValidColor,
  MuiColorInput,
  MuiColorInputButton,
} from "mui-color-input";
import { useEffect, useState } from "react";

const characteristicColorPalettes = [
  {
    name: "Cores do tema",
    colors: [
      { name: "Verde principal", hex: "#648547" },
      { name: "Azul", hex: "#3478A8" },
      { name: "Laranja", hex: "#D97925" },
      { name: "Roxo", hex: "#8052A0" },
      { name: "Vermelho", hex: "#C44747" },
      { name: "Turquesa", hex: "#16877A" },
      { name: "Mostarda", hex: "#B18A1B" },
      { name: "Rosa-escuro", hex: "#B64D78" },
    ],
  },
];

const PersonCharacteristicColorPicker = ({
  color,
  dialogOpen,
  onColorChange,
}: {
  color: string;
  dialogOpen: boolean;
  onColorChange: (color: string) => void;
}) => {
  const [colorPaletteAnchor, setColorPaletteAnchor] =
    useState<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!dialogOpen) setColorPaletteAnchor(null);
  }, [dialogOpen]);

  return (
    <div className="w-full">
      <MuiColorInput
        label="Cor"
        value={color}
        format="hex"
        fullWidth
        disablePopover
        onChange={onColorChange}
        Adornment={(props) => (
          <span className="group relative inline-flex h-8 w-8 items-center justify-center rounded-full focus-within:ring-2 focus-within:ring-gray-900 focus-within:ring-offset-2">
            <MuiColorInputButton
              {...props}
              disablePopover={false}
              aria-label="Abrir seletor de cores"
              aria-controls={
                colorPaletteAnchor ? "characteristic-color-palette" : undefined
              }
              aria-expanded={Boolean(colorPaletteAnchor)}
              aria-haspopup="dialog"
              onClick={(event) => {
                setColorPaletteAnchor(event.currentTarget);
              }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-full bg-white/80 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
            >
              <IconPencil size={14} />
            </span>
          </span>
        )}
      />
      <Popover
        id="characteristic-color-palette"
        open={Boolean(colorPaletteAnchor)}
        anchorEl={colorPaletteAnchor}
        onClose={() => setColorPaletteAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        sx={{
          "& .MuiPopover-paper": {
            marginTop: 27,
            borderRadius: 1,
            boxShadow: 3,
          },
        }}
      >
        <div
          role="dialog"
          aria-label="Seletor de cores"
          className="w-72 max-w-[calc(100vw-2rem)] p-4"
        >
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium">Cor personalizável</span>
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">{color}</span>
                <span className="group relative inline-flex h-8 w-8 items-center justify-center rounded-full focus-within:ring-2 focus-within:ring-gray-900 focus-within:ring-offset-2">
                  <input
                    type="color"
                    aria-label="Escolher cor personalizada"
                    value={matchIsValidColor(color) ? color : "#000000"}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    onChange={(event) => onColorChange(event.target.value)}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none h-7 w-7 rounded-full border border-gray-500"
                    style={{ backgroundColor: color }}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-full bg-white/80 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
                  >
                    <IconPencil size={14} />
                  </span>
                </span>
              </div>
            </div>
            {characteristicColorPalettes.map((palette) => (
              <fieldset key={palette.name} className="flex flex-col gap-2">
                <legend className="mb-2 text-sm font-medium">
                  {palette.name}
                </legend>
                <div className="grid grid-cols-8 gap-2">
                  {palette.colors.map((paletteColor) => (
                    <button
                      key={paletteColor.hex}
                      type="button"
                      aria-label={`Selecionar ${paletteColor.name} da paleta ${palette.name}`}
                      aria-pressed={color === paletteColor.hex}
                      title={`${paletteColor.name} (${palette.name})`}
                      className={`h-7 w-7 rounded-full border border-gray-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 ${
                        color === paletteColor.hex ?
                          "ring-2 ring-gray-900 ring-offset-2"
                        : ""
                      }`}
                      style={{ backgroundColor: paletteColor.hex }}
                      onClick={() => {
                        onColorChange(paletteColor.hex);
                        setColorPaletteAnchor(null);
                      }}
                    />
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
        </div>
      </Popover>
    </div>
  );
};

export default PersonCharacteristicColorPicker;