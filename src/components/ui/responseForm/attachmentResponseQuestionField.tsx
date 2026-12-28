import CAutocomplete from "@/components/ui/cAutoComplete";
import CSwitch from "@/components/ui/cSwtich";
import {
  type ResponseQuestionValue,
  isAttachmentResponseValue,
} from "@/lib/types/formSubmission/responseFormTypes";

const AttachmentResponseQuestionField = ({
  value,
  readOnly,
  onChange,
}: {
  value: ResponseQuestionValue;
  readOnly: boolean;
  onChange: (value: ResponseQuestionValue) => void;
}) => {
  const attachment =
    isAttachmentResponseValue(value) ? value : (
      {
        registered: false,
        uploaded: false,
        storageLink: null,
      }
    );

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-x-4">
        <CSwitch
          label="Registrado"
          checked={attachment.registered}
          readOnly={readOnly}
          onChange={(_, registered) => onChange({ ...attachment, registered })}
        />
        <CSwitch
          label="Enviado"
          checked={attachment.uploaded}
          readOnly={readOnly}
          onChange={(_, uploaded) => onChange({ ...attachment, uploaded })}
        />
      </div>
      <CAutocomplete
        label="Link da pasta"
        freeSolo
        options={[]}
        value={null}
        inputValue={attachment.storageLink ?? ""}
        disabled={readOnly}
        onInputChange={(_, input, reason) => {
          if (reason === "input" || reason === "clear") {
            onChange({ ...attachment, storageLink: input || null });
          }
        }}
      />
    </div>
  );
};

export default AttachmentResponseQuestionField;
