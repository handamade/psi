import { IconLoader } from "../icons/IconLoader.js";
import styles from "./spinner.module.css";

interface LoaderProps {
  /** Width and height in px, unless the CSS around it sets them. */
  size?: number;
  /** Set with `desc`, for an `aria-describedby`. It must be the loader's own id:
   * Chromium adds a `<desc>` that is named directly to the button's name. */
  id?: string;
  /** Read only through that `aria-describedby`, because the loader is
   * aria-hidden. A `<desc>` has no tooltip. */
  desc?: string;
}

/** The turning mark of a busy button and of Spinner (D184). Not exported. */
export const Loader = ({ size, id, desc }: LoaderProps) => (
  <svg id={id} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={styles.loader}>
    {desc && <desc>{desc}</desc>}
    <IconLoader size={24} />
  </svg>
);
