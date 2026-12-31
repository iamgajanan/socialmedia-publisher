import type { SVGProps } from "react";

/** An O that is also a speech bubble, sending out one post. Takes the current text color. */
export function LogoMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="8 5 87 87" fill="currentColor" aria-hidden="true" {...props}>
      <path fillRule="evenodd" d="M47 19A34 34 0 0 1 60 21.59A18 18 0 0 0 78.41 40A34 34 0 0 1 47 87H21A8 8 0 0 1 13 79V53A34 34 0 0 1 47 19ZM47 37.5A15.5 15.5 0 1 0 47 68.5A15.5 15.5 0 1 0 47 37.5ZM78 10A12 12 0 1 1 78 34A12 12 0 1 1 78 10Z" />
    </svg>
  );
}
