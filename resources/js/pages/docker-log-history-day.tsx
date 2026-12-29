/** Mockup Inertia page for Docker log history day viewer (spec 0115). */
import { Route } from "wouter";
import { LogHistoryDayPage } from "../../../web/src/modules/docker/LogHistoryDayPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupDockerLogHistoryDayPage() {
  return (
    <MockupScreen>
      <Route path="/docker/logs/history/:kind/:ref/:day" component={LogHistoryDayPage} />
    </MockupScreen>
  );
}
