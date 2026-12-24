import { useState } from "react";
import { Button, IconSearch, ToastProvider } from "@handamade/psi-react";

import { AnnounceBridge } from "../components/AnnounceBridge";
import { SearchDialog } from "../components/SearchDialog";

/** The ways on from a wrong address. The page's one announcer is here, for the
 * search's result count, as CanopyIsland has the homepage's. */
export function NotFoundActions() {
  const [searching, setSearching] = useState(false);
  return (
    <ToastProvider placement="bottom-end">
      <AnnounceBridge />
      <div className="not-found-actions">
        <Button variant="accent" size={40} href="/docs/">Docs</Button>
        <Button variant="neutral-subtle" size={40} href="/docs/components/">Components</Button>
        <Button variant="neutral-subtle" size={40} iconStart={<IconSearch />} onClick={() => setSearching(true)}>Search</Button>
      </div>
      <SearchDialog open={searching} onClose={() => setSearching(false)} />
    </ToastProvider>
  );
}
