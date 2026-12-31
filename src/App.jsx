import { useEffect } from "react";
import AuthProvider from "./context/AuthProvider";
import { useAuth } from "./context/AuthContext";
import { syncPhotoPrefs } from "./service/photoPrefs";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import VideoPage from "./pages/VideoPage/VideoPage";
import CollectionsPage from "./pages/CollectionsPage/CollectionsPage";
import CollectionVideosPage from "./pages/CollectionsVideoPage/CollectionsVideoPage";
import DiscoveryPage from "./pages/DiscoveryPage/DiscoveryPage";
import SearchResultsPage from "./pages/SearchResultsPage/SearchResultsPage";
import SettingsPage from "./pages/SettingsPage/SettingsPage";
import ProfilePage from "./pages/ProfilePage/ProfilePage";
import Header from "./components/Header/Header";
import PhotoAlbumPage from "./pages/PhotoAlbumPage/PhotoAlbumPage";
import PhotoTagsPage from "./pages/PhotoTagsPage/PhotoTagsPage";
import { SyncProvider } from "./context/SyncContext";
import { SyncAllProvider } from "./context/SyncAllContext";
import DashboardPage from "./pages/DashboardPage/DashboardPage";
import StatisticsPage from "./pages/DashboardPage/StatisticsPage";
import { SettingsProvider } from "./context/SettingsContext";
import { PreviewProvider } from "./context/PreviewContext";
import { ActorsFilterProvider } from "./context/ActorsFilterContext";
import { Toaster } from "react-hot-toast";
import ScrollToTop from "./components/ScrollToTop/ScrollToTop";
import ActorsPage from "./pages/ActorsPage/ActorsPage";
import ExplorePage from "./pages/ExplorePage/ExplorePage";
import StudiosPage from "./pages/StudiosPage/StudiosPage";
import FavoritesPage from "./pages/FavoritesPage/FavoritesPage";
import DiaryPage from "./pages/DiaryPage/DiaryPage";
import PlaylistsPage from "./pages/PlaylistsPage/PlaylistsPage";
import PlaylistPage from "./pages/PlaylistsPage/PlaylistPage";
import WishlistPage from "./pages/WishlistPage/WishlistPage";
import ChatAssistant from "./components/ChatAssistant/ChatAssistant";

/* Screens only an administrator has; a member who types the address goes home. */
function AdminOnly({ children }) {
  const { isAdmin } = useAuth();
  return isAdmin ? children : <Navigate to="/" replace />;
}

function CineBox() {
  useEffect(() => {
    // Photo preferences are saved in CineBox; keep this browser in step with them.
    syncPhotoPrefs();
  }, []);

  return (
    <SyncProvider>
     <SyncAllProvider>
      <PreviewProvider>
        <SettingsProvider>
          <Toaster
            position="top-center"
            toastOptions={{
              duration: 3000,
              style: {
                background: "#1f2937",
                color: "#fff",
                borderRadius: "12px",
                padding: "14px 18px",
              },
            }}
          />

          <BrowserRouter>
            <ActorsFilterProvider>
              <ScrollToTop />
              <Header />

              <Routes>
                <Route path="/" element={<CollectionsPage key="home" />} />
                <Route
                  path="/collections"
                  element={<CollectionsPage key="all" all />}
                />

                <Route
                  path="/videos/:collectionId/:mediaItemId"
                  element={<VideoPage />}
                />

                <Route
                  path="/collections/:id"
                  element={<CollectionVideosPage />}
                />

                <Route path="/discover/:type/:id" element={<DiscoveryPage />} />

                <Route path="/search" element={<SearchResultsPage />} />

                <Route path="/explore" element={<ExplorePage />} />
                <Route path="/studios" element={<StudiosPage />} />
                <Route path="/actors" element={<ActorsPage />} />

                <Route path="/favorites" element={<FavoritesPage />} />
                <Route path="/diary" element={<DiaryPage />} />

                <Route path="/playlists" element={<PlaylistsPage />} />
                <Route path="/playlists/:playlistId" element={<PlaylistPage />} />

                <Route path="/wishlist" element={<WishlistPage />} />

                <Route path="/dashboard" element={<AdminOnly><DashboardPage /></AdminOnly>} />
                <Route
                  path="/dashboard/statistics"
                  element={<AdminOnly><StatisticsPage /></AdminOnly>}
                />

                <Route path="/photos" element={<Navigate to="/" replace />} />
                <Route
                  path="/photos/:collectionId/tags"
                  element={<AdminOnly><PhotoTagsPage /></AdminOnly>}
                />
                <Route
                  path="/photos/:collectionId"
                  element={<PhotoAlbumPage />}
                />

                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/settings/:section" element={<SettingsPage />} />
                <Route path="/profile" element={<ProfilePage />} />
              </Routes>

              <ChatAssistant />
            </ActorsFilterProvider>
          </BrowserRouter>
        </SettingsProvider>
      </PreviewProvider>
     </SyncAllProvider>
    </SyncProvider>
  );
}

function App() {
  return (
    <AuthProvider>
      <CineBox />
    </AuthProvider>
  );
}

export default App;
