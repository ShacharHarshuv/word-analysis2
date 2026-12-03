import type { AnalyzeRandomOccurrencesOptions } from "../../api/types.js";

type FieldProps = {
  label: string;
  name: keyof AnalyzeRandomOccurrencesOptions;
  value: number;
  disabled?: boolean;
  onChange: (name: keyof AnalyzeRandomOccurrencesOptions, value: number) => void;
};

function NumberField({ label, name, value, disabled, onChange }: FieldProps) {
  return (
    <label className="block text-sm text-stone-700">
      <span className="mb-1 block text-xs font-medium text-stone-600">{label}</span>
      <input
        type="number"
        name={name}
        value={value}
        disabled={disabled}
        min={0}
        step={name === "samplesPerMillion" ? 0.1 : 1}
        className="w-full rounded border border-stone-300 px-2 py-1.5 text-sm disabled:bg-stone-100"
        onChange={(e) => onChange(name, Number(e.target.value))}
      />
    </label>
  );
}

export function AnalyzeRandomOccurrencesFormFields({
  options,
  disabled,
  onChange,
}: {
  options: AnalyzeRandomOccurrencesOptions;
  disabled?: boolean;
  onChange: (options: AnalyzeRandomOccurrencesOptions) => void;
}) {
  const setField = (
    name: keyof AnalyzeRandomOccurrencesOptions,
    value: number,
  ) => {
    onChange({ ...options, [name]: value });
  };

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <NumberField
        label="Start index (rank)"
        name="startIndex"
        value={options.startIndex}
        disabled={disabled}
        onChange={setField}
      />
      <NumberField
        label="End index (rank)"
        name="endIndex"
        value={options.endIndex}
        disabled={disabled}
        onChange={setField}
      />
      <NumberField
        label="Samples per million (corpus count)"
        name="samplesPerMillion"
        value={options.samplesPerMillion}
        disabled={disabled}
        onChange={setField}
      />
      <NumberField
        label="Min samples per word"
        name="minSamplesPerWord"
        value={options.minSamplesPerWord}
        disabled={disabled}
        onChange={setField}
      />
      <NumberField
        label="Max samples per word"
        name="maxSamplesPerWord"
        value={options.maxSamplesPerWord}
        disabled={disabled}
        onChange={setField}
      />
    </div>
  );
}