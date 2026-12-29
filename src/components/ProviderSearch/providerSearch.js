import { useEffect, useState } from "react";
import { getProviders } from "../../service/providerApi";

// The optional search fields a provider may declare, beyond title and year.
export const FILTERS = [
  { key: "id", label: "ID or page address" },
  { key: "code", label: "Catalogue number" },
  { key: "actors", label: "Actors", hint: "Separate with commas" },
  { key: "director", label: "Director" },
  { key: "studio", label: "Studio" },
  { key: "genres", label: "Genres", hint: "Separate with commas" },
  { key: "tags", label: "Tags", hint: "Separate with commas" },
  { key: "country", label: "Country" },
  { key: "language", label: "Language" },
];

const TMDB = { id: "tmdb", name: "TMDB", searchFields: ["title", "year", "id"] };

/* TMDB is always offered, so that a missing key is explained; others once they work. */
const offered = (provider) =>
  provider.builtIn || provider.status === "READY" || provider.status === "ERROR";

/** The providers to choose from, the chosen one, and what was typed into its filters. */
export function useProviderSearch() {
  const [providers, setProviders] = useState([TMDB]);
  const [providerId, setProviderId] = useState(TMDB.id);
  const [filters, setFilters] = useState({});

  useEffect(() => {
    let cancelled = false;

    // Without the list, TMDB still works.
    getProviders()
      .then(({ providers: all }) => {
        if (cancelled) return;
        const usable = all.filter(offered);
        setProviders(usable);
        setProviderId((usable.find((item) => item.status === "READY") ?? usable[0]).id);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const provider = providers.find((item) => item.id === providerId) ?? TMDB;
  const searches = (field) => provider.searchFields.includes(field);
  const extraFields = FILTERS.filter((filter) => searches(filter.key));
  // Only what this provider asks for, whatever was typed for another.
  const asked = () =>
    Object.fromEntries(extraFields.map(({ key }) => [key, filters[key]?.trim() || null]));

  return { providers, provider, setProviderId, filters, setFilters, searches, extraFields, asked };
}
