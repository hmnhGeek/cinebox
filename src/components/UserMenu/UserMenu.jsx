import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, LogOut, NotebookPen, Settings, UserRound } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import Avatar from "../Avatar/Avatar";
import "./UserMenu.css";

const PAGES = [
  { path: "/profile", label: "My profile", icon: UserRound },
  { path: "/diary", label: "My diary", icon: NotebookPen },
  { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard, adminOnly: true },
  { path: "/settings", label: "Settings", icon: Settings },
];

export default function UserMenu() {
  const { user, isAdmin, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const here = PAGES.find((page) => pathname.startsWith(page.path));

  useEffect(() => {
    if (!open) return undefined;

    const onPointer = (event) => {
      if (!root.current.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current.focus();
      }
    };

    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="user-menu" ref={root}>
      <button
        type="button"
        ref={trigger}
        className={`user-menu-trigger ${here ? "is-active" : ""}`}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={`Account: ${user.displayName}`}
        title={user.displayName}
      >
        <Avatar name={user.displayName} src={user.avatar} size={38} />
      </button>

      {open && (
        <div className="user-menu-panel">
          <div className="user-menu-who">
            <Avatar name={user.displayName} src={user.avatar} size={48} />
            <div>
              <p className="user-menu-name">{user.displayName}</p>
              <p className="user-menu-role">{isAdmin ? "Administrator" : "Member"}</p>
            </div>
          </div>
          {PAGES.filter((page) => isAdmin || !page.adminOnly).map(({ path, label, icon: Icon }) => (
            <button
              key={path}
              type="button"
              className="user-menu-page"
              aria-current={here?.path === path ? "page" : undefined}
              onClick={() => {
                setOpen(false);
                navigate(path);
              }}
            >
              <Icon size={16} strokeWidth={1.6} aria-hidden="true" />
              {label}
            </button>
          ))}
          <button type="button" className="user-menu-leave" onClick={signOut}>
            <LogOut size={16} strokeWidth={1.6} aria-hidden="true" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
