import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowUp, ChevronRight, X } from "lucide-react";
import {
  ASSISTANT_CONFIG_CHANGED_EVENT,
  confirmAssistantImport,
  getAssistantStatus,
  resolveAssistantImageUrl,
  sendAssistantActorChoice,
  sendAssistantMessage,
} from "../../service/assistantApi";
import cineToast from "../CineToast/CineToast";
import "./ChatAssistant.css";

const ASSISTANT_NAME = "Knox";
const MAX_MESSAGE_LENGTH = 500;
const HISTORY_TURNS = 6;

const SUGGESTIONS = [
  { label: "A great comedy for tonight" },
  { label: "Something similar to a movie I own" },
  { label: "Play a movie with my favourite actor" },
  {
    label: "Add a movie from my computer",
    prefill: "Move this movie into my collection: ",
  },
  {
    label: "Find a movie I half-remember",
    prefill: "I'm trying to remember a movie where ",
  },
];

const CONFIDENCE_LABELS = {
  HIGH: "Very likely",
  MEDIUM: "Possible",
  LOW: "Long shot",
};

function getGreeting() {
  const hour = new Date().getHours();

  if (hour < 5) return "Late night";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/**
 * Knox's emblem: a four-point star of light inside a gold ring.
 */
function KnoxMark({ size = 40, thinking = false }) {
  const id = useId().replace(/:/g, "");

  return (
    <svg
      className={`cineguide-mark ${thinking ? "is-thinking" : ""}`}
      viewBox="0 0 48 48"
      width={size}
      height={size}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ecd9ab" />
          <stop offset="1" stopColor="#a8884a" />
        </linearGradient>
        <radialGradient id={`${id}-bg`} cx="0.32" cy="0.28" r="1">
          <stop offset="0" stopColor="#2c2a24" />
          <stop offset="1" stopColor="#121211" />
        </radialGradient>
      </defs>

      <circle
        cx="24"
        cy="24"
        r="22.6"
        fill={`url(#${id}-bg)`}
        stroke={`url(#${id}-gold)`}
        strokeWidth="1.4"
      />
      <circle
        cx="24"
        cy="24"
        r="17.6"
        fill="none"
        stroke="#c4a66a"
        strokeOpacity="0.28"
        strokeWidth="0.8"
      />
      <path
        className="cineguide-star"
        d="M24 9.5C25.2 18.4 29.6 22.8 38.5 24C29.6 25.2 25.2 29.6 24 38.5C22.8 29.6 18.4 25.2 9.5 24C18.4 22.8 22.8 18.4 24 9.5Z"
        fill={`url(#${id}-gold)`}
      />
      <circle cx="35.2" cy="12.8" r="1.5" fill="#e2cca4" />
    </svg>
  );
}

function ResultCard({ result, onOpen }) {
  const video = result.video;
  const [imageFailed, setImageFailed] = useState(false);
  const thumbnail = resolveAssistantImageUrl(video.thumbnailUrl);

  return (
    <button
      type="button"
      className="cineguide-result"
      onClick={() => onOpen(video)}
      aria-label={`Open ${video.title}`}
    >
      <span className="cineguide-result-thumb">
        {thumbnail && !imageFailed ? (
          <img
            src={thumbnail}
            alt=""
            loading="lazy"
            onError={() => setImageFailed(true)}
          />
        ) : null}
      </span>

      <span className="cineguide-result-body">
        <span className="cineguide-result-title">{video.title}</span>

        <span className="cineguide-result-meta">
          {video.year ? (
            <span className="cineguide-result-year">{video.year}</span>
          ) : null}

          {CONFIDENCE_LABELS[result.confidence] ? (
            <span
              className={`cineguide-confidence is-${result.confidence.toLowerCase()}`}
            >
              {CONFIDENCE_LABELS[result.confidence]}
            </span>
          ) : null}
        </span>

        {result.reason ? (
          <span className="cineguide-result-reason">{result.reason}</span>
        ) : null}
      </span>

      <ChevronRight
        className="cineguide-result-arrow"
        size={18}
        strokeWidth={1.6}
        aria-hidden="true"
      />
    </button>
  );
}

function ActorOption({ option, disabled, onChoose }) {
  const [imageFailed, setImageFailed] = useState(false);
  const image = resolveAssistantImageUrl(option.profileImageUrl);
  const count = option.movieCount;

  return (
    <button
      type="button"
      className="cineguide-option"
      onClick={() => onChoose(option)}
      disabled={disabled}
    >
      <span className="cineguide-option-avatar">
        {image && !imageFailed ? (
          <img
            src={image}
            alt=""
            loading="lazy"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <span aria-hidden="true">
            {option.name?.charAt(0)?.toUpperCase() || "?"}
          </span>
        )}
      </span>

      <span className="cineguide-option-text">
        <span className="cineguide-option-name">{option.name}</span>
        <span className="cineguide-option-count">
          {count} {count === 1 ? "movie" : "movies"}
        </span>
      </span>
    </button>
  );
}

function ImportPlanCard({ plan, disabled, onChoose, onCancel }) {
  return (
    <div className="cineguide-import">
      <p className="cineguide-import-heading">
        Move <strong>{plan.fileName}</strong> into{" "}
        <strong>{plan.collectionTitle}</strong>
      </p>

      <div className="cineguide-options">
        {plan.candidates.map((candidate) => (
          <button
            key={candidate.tmdbId}
            type="button"
            className="cineguide-option cineguide-import-option"
            onClick={() => onChoose(candidate)}
            disabled={disabled}
          >
            <span className="cineguide-option-text">
              <span className="cineguide-option-name">
                {candidate.title}
                {candidate.year ? ` (${candidate.year})` : ""}
              </span>

              {candidate.overview ? (
                <span className="cineguide-option-count">
                  {candidate.overview}
                </span>
              ) : null}
            </span>
          </button>
        ))}
      </div>

      <button
        type="button"
        className="cineguide-text-button cineguide-import-cancel"
        onClick={onCancel}
        disabled={disabled}
      >
        None of these, cancel
      </button>
    </div>
  );
}

function ChatAssistant() {
  const navigate = useNavigate();

  const [isEnabled, setIsEnabled] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [busyLabel, setBusyLabel] = useState("");
  const [error, setError] = useState("");

  const inputRef = useRef(null);
  const listRef = useRef(null);
  const abortRef = useRef(null);

  const close = useCallback(() => setIsOpen(false), []);

  // The assistant is optional: it only appears when the backend reports
  // that an AI provider key is configured.
  useEffect(() => {
    let controller = new AbortController();

    function refreshStatus() {
      controller.abort();
      controller = new AbortController();

      getAssistantStatus({ signal: controller.signal })
        .then((enabled) => {
          setIsEnabled(enabled);

          // Switching the assistant off also closes an open panel.
          if (!enabled) setIsOpen(false);
        })
        .catch((error) => {
          if (error?.name !== "AbortError") setIsEnabled(false);
        });
    }

    refreshStatus();
    window.addEventListener(ASSISTANT_CONFIG_CHANGED_EVENT, refreshStatus);

    return () => {
      controller.abort();
      window.removeEventListener(
        ASSISTANT_CONFIG_CHANGED_EVENT,
        refreshStatus,
      );
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        close();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, close]);

  useEffect(() => {
    const list = listRef.current;

    if (list) {
      list.scrollTop = list.scrollHeight;
    }
  }, [messages, isSending, error]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const openVideo = useCallback(
    (video, { autoPlay = false } = {}) => {
      if (!video?.collectionId || !video?.id) return;

      navigate(
        `/videos/${encodeURIComponent(video.collectionId)}/${encodeURIComponent(
          video.id,
        )}`,
        autoPlay ? { state: { autoPlay: true } } : undefined,
      );
      close();
    },
    [navigate, close],
  );

  const applyResponse = useCallback(
    (data) => {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: data.reply || "Here's what I found.",
          results: data.results,
          options: data.action === "CLARIFY" ? data.options : [],
          importPlan:
            data.action === "IMPORT_CONFIRM" ? data.importPlan : null,
        },
      ]);

      if (data.action === "PLAY" && data.playTarget) {
        cineToast.info(data.reply, { title: ASSISTANT_NAME });
        openVideo(data.playTarget, { autoPlay: true });
      }
    },
    [openVideo],
  );

  const runRequest = useCallback(
    async (request, label = "") => {
      const controller = new AbortController();
      abortRef.current = controller;

      setError("");
      setBusyLabel(label);
      setIsSending(true);

      try {
        applyResponse(await request(controller.signal));
      } catch (requestError) {
        if (requestError?.name === "AbortError") return;

        setError(
          requestError?.message ||
            "The assistant is unavailable right now. Please try again.",
        );
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setIsSending(false);
          setBusyLabel("");
        }
      }
    },
    [applyResponse],
  );

  const send = useCallback(
    (text) => {
      const message = text.trim();

      if (!message || isSending) return;

      const history = messages
        .slice(-HISTORY_TURNS)
        .map(({ role, content }) => ({ role, content }));

      setMessages((current) => [
        ...current,
        { role: "user", content: message },
      ]);
      setInput("");

      runRequest((signal) =>
        sendAssistantMessage(message, history, { signal }),
      );
    },
    [messages, isSending, runRequest],
  );

  const chooseActor = useCallback(
    (messageIndex, option) => {
      if (isSending) return;

      setMessages((current) => [
        ...current.map((message, index) =>
          index === messageIndex ? { ...message, options: [] } : message,
        ),
        { role: "user", content: option.name },
      ]);

      runRequest((signal) =>
        sendAssistantActorChoice(option.id, option.name, { signal }),
      );
    },
    [isSending, runRequest],
  );

  const chooseImport = useCallback(
    (messageIndex, plan, candidate) => {
      if (isSending) return;

      const label = candidate.year
        ? `${candidate.title} (${candidate.year})`
        : candidate.title;

      setMessages((current) => [
        ...current.map((message, index) =>
          index === messageIndex ? { ...message, importPlan: null } : message,
        ),
        { role: "user", content: `Import as ${label}` },
      ]);

      runRequest(
        (signal) =>
          confirmAssistantImport(plan.token, candidate.tmdbId, { signal }),
        "Moving your file and fetching details. Large files can take a minute.",
      );
    },
    [isSending, runRequest],
  );

  const cancelImport = useCallback((messageIndex) => {
    setMessages((current) => [
      ...current.map((message, index) =>
        index === messageIndex ? { ...message, importPlan: null } : message,
      ),
      {
        role: "assistant",
        content: "No problem. I haven't moved or changed anything.",
      },
    ]);
  }, []);

  function handleSubmit(event) {
    event.preventDefault();
    send(input);
  }

  function handleNewChat() {
    abortRef.current?.abort();
    abortRef.current = null;
    setMessages([]);
    setError("");
    setIsSending(false);
    setBusyLabel("");
    inputRef.current?.focus();
  }

  if (!isEnabled) return null;

  if (!isOpen) {
    return (
      <button
        type="button"
        className="cineguide-launcher"
        onClick={() => setIsOpen(true)}
        aria-label={`Ask ${ASSISTANT_NAME}, your film companion`}
      >
        <KnoxMark size={56} />
        <span className="cineguide-launcher-label">Ask {ASSISTANT_NAME}</span>
      </button>
    );
  }

  return (
    <aside
      className="cineguide"
      role="dialog"
      aria-label={`${ASSISTANT_NAME}, your film companion`}
    >
      <header className="cineguide-header">
        <KnoxMark size={42} thinking={isSending} />

        <span className="cineguide-identity">
          <span className="cineguide-name">{ASSISTANT_NAME}</span>
          <span className="cineguide-role">Your film companion</span>
        </span>

        <span className="cineguide-actions">
          {messages.length > 0 && (
            <button
              type="button"
              className="cineguide-text-button"
              onClick={handleNewChat}
            >
              New chat
            </button>
          )}

          <button
            type="button"
            className="cineguide-icon-button"
            onClick={close}
            aria-label={`Close ${ASSISTANT_NAME}`}
          >
            <X size={18} strokeWidth={1.6} aria-hidden="true" />
          </button>
        </span>
      </header>

      <div className="cineguide-messages" ref={listRef}>
        {messages.length === 0 && (
          <div className="cineguide-welcome">
            <KnoxMark size={64} />
            <h2>{getGreeting()}.</h2>
            <p>What would you like to watch tonight? Or just say hello.</p>

            <div className="cineguide-suggestions">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion.label}
                  type="button"
                  onClick={() => {
                    if (suggestion.prefill) {
                      setInput(suggestion.prefill);
                      inputRef.current?.focus();
                    } else {
                      send(suggestion.label);
                    }
                  }}
                  disabled={isSending}
                >
                  {suggestion.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message, index) => (
          <div
            key={index}
            className={`cineguide-message cineguide-message-${message.role}`}
          >
            <p>{message.content}</p>

            {message.options?.length > 0 && (
              <div className="cineguide-options">
                {message.options.map((option) => (
                  <ActorOption
                    key={option.id}
                    option={option}
                    disabled={isSending}
                    onChoose={(chosen) => chooseActor(index, chosen)}
                  />
                ))}
              </div>
            )}

            {message.importPlan && (
              <ImportPlanCard
                plan={message.importPlan}
                disabled={isSending}
                onChoose={(candidate) =>
                  chooseImport(index, message.importPlan, candidate)
                }
                onCancel={() => cancelImport(index)}
              />
            )}

            {message.results?.length > 0 && (
              <div className="cineguide-results">
                {message.results.map((result) => (
                  <ResultCard
                    key={result.video.id}
                    result={result}
                    onOpen={(video) => openVideo(video)}
                  />
                ))}
              </div>
            )}
          </div>
        ))}

        {isSending && (
          <div
            className="cineguide-message cineguide-message-assistant cineguide-typing"
            role="status"
            aria-label={`${ASSISTANT_NAME} is searching your library`}
          >
            <span />
            <span />
            <span />
            {busyLabel ? (
              <em className="cineguide-typing-label">{busyLabel}</em>
            ) : null}
          </div>
        )}

        {error && (
          <div className="cineguide-error" role="alert">
            {error}
          </div>
        )}
      </div>

      <form className="cineguide-form" onSubmit={handleSubmit}>
        <div className="cineguide-input-wrap">
          <input
            ref={inputRef}
            type="text"
            value={input}
            maxLength={MAX_MESSAGE_LENGTH}
            onChange={(event) => setInput(event.target.value)}
            placeholder={`Ask ${ASSISTANT_NAME} for a movie, or just chat…`}
            aria-label={`Message ${ASSISTANT_NAME}`}
            disabled={isSending}
          />

          <button
            type="submit"
            className="cineguide-send"
            disabled={isSending || input.trim().length === 0}
            aria-label="Send message"
          >
            <ArrowUp size={17} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <p className="cineguide-footnote">
          Movie picks come only from your own library. Knox cannot see your photos; use the search box for those.
        </p>
      </form>
    </aside>
  );
}

export default ChatAssistant;
