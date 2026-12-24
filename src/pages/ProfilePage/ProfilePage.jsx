import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Camera, Clapperboard, Images, KeyRound, LifeBuoy, LogOut, PenLine, Trash2 } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { changePassword, removeMyPicture, setMyPicture } from "../../service/authApi";
import { getAllCollections } from "../../service/collectionApi";
import { getFavorites, resolveFavoriteImageUrl } from "../../service/favoritesApi";
import { getPhotoCollections } from "../../service/photoApi";
import { getPhotoFavorites } from "../../service/photoFavorites";
import { getProfileSummary } from "../../service/playbackApi";
import Avatar from "../../components/Avatar/Avatar";
import preparePicture from "../../components/Avatar/preparePicture";
import PasswordForm from "../../components/AuthScreen/PasswordForm";
import RecoveryCode from "../../components/AuthScreen/RecoveryCode";
import AccountDialog from "../../components/UserMenu/AccountDialog";
import cineToast from "../../components/CineToast/CineToast";
import ContinueWatching from "../ContinueWatching/ContinueWatching";
import BioForm from "./BioForm";
import BioReader from "./BioReader";
import "./ProfilePage.css";

const month = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });

function watchTime(seconds) {
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

/* A row of posters, each opening its film. */
function Shelf({ title, items, action }) {
  return (
    <section className="profile-section" aria-label={title}>
      <div className="profile-section-heading">
        <h2>{title}</h2>
        {action}
      </div>
      <ul className="profile-shelf">
        {items.map((item) => (
          <li key={item.mediaItemId}>
            <Link
              className="profile-poster"
              to={`/videos/${encodeURIComponent(item.collectionId)}/${encodeURIComponent(item.mediaItemId)}`}
            >
              <span className="profile-poster-art">
                <span aria-hidden="true">{item.title?.[0]?.toUpperCase()}</span>
                <img
                  src={resolveFavoriteImageUrl(item.posterUrl)}
                  alt=""
                  loading="lazy"
                  onError={(event) => event.currentTarget.remove()}
                />
              </span>
              <span className="profile-poster-title">{item.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function ProfilePage() {
  const { user, isAdmin, signOut, refresh } = useAuth();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const picker = useRef(null);
  const closeDialog = () => setDialog(null);

  useEffect(() => {
    let current = true;
    Promise.all([
      getProfileSummary(),
      getFavorites({ size: 12 }),
      getPhotoFavorites(),
      getAllCollections(),
      getPhotoCollections(),
    ])
      .then(([summary, favorites, photos, movies, albums]) => {
        if (current) setData({ summary, favorites, photos, movies, albums });
      })
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [attempt]);

  const savePicture = async (action, done) => {
    setBusy(true);
    try {
      await action();
      await refresh();
      cineToast.success(done);
    } catch (err) {
      cineToast.error(err.message, { title: "Profile photo" });
    } finally {
      setBusy(false);
    }
  };

  const choosePicture = (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (file) {
      savePicture(async () => setMyPicture(await preparePicture(file)), "Your photo was saved.");
    }
  };

  const summary = data?.summary;
  const favoriteCount = data ? data.favorites.totalElements + (data.photos?.length || 0) : 0;
  const stats = [
    ["Watched", summary?.watched],
    ["In progress", summary?.inProgress],
    ["Time watched", summary && watchTime(summary.secondsWatched)],
    ["Favourites", data && favoriteCount],
  ];
  const collections = data
    ? [
        ...data.movies.map((c) => ({ id: c.id, name: c.title, to: `/collections/${c.id}`, icon: Clapperboard })),
        ...data.albums.map((c) => ({ id: c.id, name: c.name, to: `/photos/${c.id}`, icon: Images })),
      ]
    : [];

  const longBio = (user.bio?.length ?? 0) > 420 || (user.bio?.split("\n").length ?? 0) > 6;

  return (
    <main className="profile-page">
      <header className="profile-hero">
        <div className="profile-portrait">
          <Avatar name={user.displayName} src={user.avatar} size={176} />
          <input ref={picker} type="file" accept="image/*" onChange={choosePicture} hidden />
          <button
            type="button"
            disabled={busy}
            onClick={() => picker.current.click()}
            aria-label={user.avatar ? "Change photo" : "Add photo"}
            title={user.avatar ? "Change photo" : "Add photo"}
          >
            <Camera size={17} strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>
        <div className="profile-who">
          <p className="profile-eyebrow">{isAdmin ? "Administrator" : "Member"}</p>
          <h1>{user.displayName}</h1>
          <p className="profile-handle">
            @{user.username}
            {summary?.memberSince && ` · Joined ${month.format(new Date(summary.memberSince))}`}
          </p>
          {user.bio && (
            <blockquote className="profile-bio">
              <p className={longBio ? "is-folded" : undefined}>{user.bio}</p>
              {longBio && (
                <button
                  type="button"
                  className="profile-text-button"
                  aria-haspopup="dialog"
                  onClick={() => setDialog("read-bio")}
                >
                  Read more
                </button>
              )}
            </blockquote>
          )}
          <button type="button" className="profile-text-button" onClick={() => setDialog("bio")}>
            <PenLine size={14} strokeWidth={1.6} aria-hidden="true" />
            {user.bio ? "Edit bio" : "Add a bio"}
          </button>
          {user.avatar && (
            <button
              type="button"
              className="profile-text-button"
              disabled={busy}
              onClick={() => savePicture(removeMyPicture, "Your photo was removed.")}
            >
              <Trash2 size={14} strokeWidth={1.6} aria-hidden="true" />
              Remove photo
            </button>
          )}
        </div>
      </header>

      {failed ? (
        <div className="profile-note" role="alert">
          <p>Your viewing history could not be loaded.</p>
          <button
            type="button"
            className="profile-button"
            onClick={() => {
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          <dl className="profile-stats" aria-busy={!data}>
            {stats.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{data ? value : <span className="profile-placeholder" />}</dd>
              </div>
            ))}
          </dl>

          <div className="profile-continue">
            <ContinueWatching />
          </div>

          {data && !summary.watched && !summary.inProgress && !favoriteCount && (
            <p className="profile-note">
              What you watch and favourite will gather here. <Link to="/">Browse the library</Link>
            </p>
          )}
          {summary?.recentlyWatched.length > 0 && (
            <Shelf title="Recently watched" items={summary.recentlyWatched} />
          )}
          {data?.favorites.content.length > 0 && (
            <Shelf
              title="Favourites"
              items={data.favorites.content}
              action={<Link to="/favorites">View all</Link>}
            />
          )}
          {collections.length > 0 && (
            <section className="profile-section" aria-label="Your collections">
              <div className="profile-section-heading">
                <h2>Your collections</h2>
              </div>
              <ul className="profile-collections">
                {collections.map(({ id, name, to, icon: Icon }) => (
                  <li key={id}>
                    <Link to={to}>
                      <Icon size={16} strokeWidth={1.6} aria-hidden="true" />
                      {name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <section className="profile-section" aria-label="Security">
        <div className="profile-section-heading">
          <h2>Security</h2>
        </div>
        <ul className="profile-security">
          <li>
            <KeyRound size={18} strokeWidth={1.6} aria-hidden="true" />
            <div>
              <h3>Password</h3>
              <p>Changing it signs you out everywhere else.</p>
            </div>
            <button type="button" className="profile-button" onClick={() => setDialog("password")}>
              Change password
            </button>
          </li>
          {isAdmin && (
            <li>
              <LifeBuoy size={18} strokeWidth={1.6} aria-hidden="true" />
              <div>
                <h3>Recovery code</h3>
                <p>Saved. It was shown once and cannot be shown again; you can make a new one.</p>
              </div>
              <button type="button" className="profile-button" onClick={() => setDialog("recovery")}>
                New recovery code
              </button>
            </li>
          )}
          <li>
            <LogOut size={18} strokeWidth={1.6} aria-hidden="true" />
            <div>
              <h3>This browser</h3>
              <p>Sign out of CineBox here.</p>
            </div>
            <button type="button" className="profile-button" onClick={signOut}>
              Sign out
            </button>
          </li>
        </ul>
      </section>

      {dialog === "read-bio" && (
        <BioReader
          name={user.displayName}
          handle={user.username}
          picture={user.avatar}
          bio={user.bio}
          onEdit={() => setDialog("bio")}
          onClose={closeDialog}
        />
      )}

      {dialog === "bio" && (
        <AccountDialog
          icon={PenLine}
          title={user.bio ? "Edit your bio" : "Add a bio"}
          description="A few words about you, shown on your profile."
          onClose={closeDialog}
        >
          <BioForm
            current={user.bio}
            onCancel={closeDialog}
            onDone={async () => {
              await refresh();
              cineToast.success("Your bio was saved.");
              closeDialog();
            }}
          />
        </AccountDialog>
      )}
      {dialog === "password" && (
        <AccountDialog
          icon={KeyRound}
          title="Change password"
          description="Every other browser signed in to your account is signed out."
          onClose={closeDialog}
        >
          <PasswordForm
            currentLabel="Current password"
            onSubmit={changePassword}
            onDone={() => {
              cineToast.success("Your password was changed.");
              closeDialog();
            }}
          />
        </AccountDialog>
      )}
      {dialog === "recovery" && (
        <AccountDialog
          icon={LifeBuoy}
          title="New recovery code"
          description="It replaces the one you saved before, and is shown only once."
          onClose={closeDialog}
        >
          <RecoveryCode
            askPassword
            onDone={() => {
              cineToast.success("Your new recovery code is saved.");
              closeDialog();
            }}
          />
        </AccountDialog>
      )}
    </main>
  );
}
