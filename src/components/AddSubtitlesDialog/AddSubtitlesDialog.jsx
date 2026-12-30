import { useState } from "react";
import { Captions, FileText, UploadCloud } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import cineToast from "../CineToast/CineToast";
import { addSubtitle } from "../../service/subtitleApi";
import { languageOf, SUBTITLE_ACCEPT, subtitleProblem } from "../../service/subtitleFiles";
import LanguageSelect from "./LanguageSelect";
import "./AddSubtitlesDialog.css";

/** Takes a subtitle file, chosen or dropped, and saves it beside the video. */
export default function AddSubtitlesDialog({ mediaItemId, title, onClose }) {
  const [file, setFile] = useState(null);
  const [language, setLanguage] = useState("");
  const [problem, setProblem] = useState("");
  const [over, setOver] = useState(false);

  const take = (chosen) => {
    if (!chosen) return;
    const wrong = subtitleProblem(chosen);
    setProblem(wrong);
    setFile(wrong ? null : chosen);
    if (!wrong) setLanguage(languageOf(chosen.name));
  };

  return (
    <CineDialog
      icon={Captions}
      title="Add subtitles"
      note={`Saved beside ${title || "the video"}. Nothing already there is replaced.`}
      submitLabel="Add subtitles"
      busyLabel="Adding..."
      submitDisabled={!file}
      onSubmit={async () => {
        const track = await addSubtitle(mediaItemId, file, language);
        cineToast.success(`Added ${track.label}.`, { title: "Subtitles" });
        onClose();
      }}
      onClose={onClose}
    >
      <label
        className={`addsubs-drop${over ? " is-over" : ""}${file ? " has-file" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          take(event.dataTransfer.files[0]);
        }}
      >
        <input type="file" accept={SUBTITLE_ACCEPT} onChange={(event) => take(event.target.files[0])} />
        <span className="addsubs-drop-icon" aria-hidden="true">
          {file ? <FileText size={26} strokeWidth={1.4} /> : <UploadCloud size={28} strokeWidth={1.4} />}
        </span>
        <strong>{file ? file.name : "Drop a subtitle file here"}</strong>
        <small>{file ? "click to choose another" : "or click to choose .srt, .vtt, .ass or .ssa"}</small>
      </label>
      {problem && (
        <p className="addsubs-problem" role="alert">
          {problem}
        </p>
      )}
      <LanguageSelect value={language} onChange={setLanguage} />
    </CineDialog>
  );
}
