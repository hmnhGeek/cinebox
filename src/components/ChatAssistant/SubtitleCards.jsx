import { useEffect, useState } from "react";
import { getSearchResults } from "../../service/searchApis";
import { languageOf, titleGuess } from "../../service/subtitleFiles";
import LanguageSelect from "../AddSubtitlesDialog/LanguageSelect";

/*
 * Both cards only offer: nothing is added until a film is pressed.
 */
function Films({ films, disabled, onChoose }) {
  return (
    <div className="cineguide-options">
      {films.map((film) => (
        <button
          key={film.id}
          type="button"
          className="cineguide-option cineguide-import-option"
          onClick={() => onChoose(film)}
          disabled={disabled}
        >
          <span className="cineguide-option-text">
            <span className="cineguide-option-name">
              Add to {film.title}
              {film.year ? ` (${film.year})` : ""}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

function Card({ fileName, language, onLanguage, disabled, onCancel, children }) {
  return (
    <div className="cineguide-import">
      <p className="cineguide-import-heading">
        Subtitle file <strong>{fileName}</strong>
      </p>
      <div className="cineguide-subtitle-language">
        <LanguageSelect value={language} onChange={onLanguage} />
      </div>
      {children}
      <button
        type="button"
        className="cineguide-text-button cineguide-import-cancel"
        onClick={onCancel}
        disabled={disabled}
      >
        Cancel
      </button>
    </div>
  );
}

/** A file named by its path: the server offers the films. */
export function SubtitlePlanCard({ plan, disabled, onChoose, onCancel }) {
  const [language, setLanguage] = useState(() => languageOf(plan.fileName));

  return (
    <Card {...{ language, disabled, onCancel }} fileName={plan.fileName} onLanguage={setLanguage}>
      <Films films={plan.candidates} disabled={disabled} onChoose={(film) => onChoose(film, language)} />
    </Card>
  );
}

/** An attached file: the person searches for the film. */
export function AttachedSubtitleCard({ file, disabled, onChoose, onCancel }) {
  const [language, setLanguage] = useState(() => languageOf(file.name));
  const [query, setQuery] = useState(() => titleGuess(file.name));
  const [found, setFound] = useState({ query: null, films: [] });
  const wanted = query.trim();

  useEffect(() => {
    if (!wanted) return undefined;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      getSearchResults(wanted, 0, 5)
        .then((page) => {
          if (!cancelled) setFound({ query: wanted, films: page?.content || [] });
        })
        .catch(() => {
          if (!cancelled) setFound({ query: wanted, films: [] });
        });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [wanted]);

  return (
    <Card {...{ language, disabled, onCancel }} fileName={file.name} onLanguage={setLanguage}>
      <input
        type="search"
        className="cineguide-subtitle-search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Which film is it for?"
        aria-label="Which film is it for?"
        disabled={disabled}
      />
      <Films
        films={wanted ? found.films : []}
        disabled={disabled}
        onChoose={(film) => onChoose(film, language)}
      />
      {wanted && found.query === wanted && found.films.length === 0 && (
        <p className="cineguide-import-heading" role="status">
          No film by that name.
        </p>
      )}
    </Card>
  );
}
