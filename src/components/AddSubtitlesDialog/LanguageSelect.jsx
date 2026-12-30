import { Languages } from "lucide-react";
import Picker from "../Picker/Picker";
import { SUBTITLE_LANGUAGES } from "../../service/subtitleFiles";

const OPTIONS = [
  { id: "", title: "Not stated" },
  ...SUBTITLE_LANGUAGES.map(([id, title]) => ({ id, title })),
];

export default function LanguageSelect({ value, onChange }) {
  return (
    <Picker
      label="Language"
      icon={Languages}
      options={OPTIONS}
      chosen={value}
      onChoose={onChange}
      searchable
    />
  );
}
