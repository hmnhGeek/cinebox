import { useEffect, useState } from "react";
import { getAbout } from "../../service/aboutApi";
import "./AboutSettings.css";

/** The version, who can reach this CineBox, and the legal note. */
function AboutSettings() {
  const [about, setAbout] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getAbout({ signal: controller.signal })
      .then(setAbout)
      .catch((error) => {
        if (error?.name !== "AbortError") setFailed(true);
      });
    return () => controller.abort();
  }, []);

  const value = (text) => (failed ? "Unavailable" : about ? text() : "Loading...");

  return (
    <>
      <div className="settings-row">
        <div className="settings-row-content">
          <h3>Version</h3>
          <p>The CineBox release running on this computer.</p>
        </div>
        <span className="aboutsettings-value">{value(() => about.version)}</span>
      </div>

      <div className="settings-row">
        <div className="settings-row-content">
          <h3>Who can reach CineBox</h3>
          <p>
            {about?.lanOn
              ? "LAN mode is on, so approved devices on your network can watch too."
              : "Only this computer. To watch on a phone or TV, turn on LAN mode from the CineBox tray icon."}
          </p>
        </div>
        <span className={`aboutsettings-value${about?.lanOn ? " is-on" : ""}`}>
          {value(() => (about.lanOn ? "Your network" : "This computer"))}
        </span>
      </div>

      <p className="aboutsettings-legal">
        CineBox™ © 2026{" "}
        <a href="https://github.com/hmnhGeek" target="_blank" rel="noopener noreferrer">
          Himanshu Sharma
        </a>
        . The CineBox name, logo and artwork are reserved and are not covered by the MIT
        licence of the code.
      </p>
    </>
  );
}

export default AboutSettings;
