import { NavLink } from "react-router-dom";

export default function DashboardTabs() {
  const className = ({ isActive }) =>
    `dashboard-tab${isActive ? " is-active" : ""}`;

  return (
    <nav className="dashboard-tabs" aria-label="Dashboard sections">
      <NavLink to="/dashboard" end className={className}>
        Overview
      </NavLink>
      <NavLink to="/dashboard/statistics" className={className}>
        Statistics
      </NavLink>
    </nav>
  );
}
