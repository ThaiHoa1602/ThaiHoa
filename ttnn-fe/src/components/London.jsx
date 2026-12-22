import React from "react";
const repeat = (n, fn) =>
  Array.from({ length: n }, (_, i) => <g key={i}>{fn(i)}</g>);
export default function London() {
  return (
    <svg
      viewBox="0 0 560 435"
      aria-label="Minh họa London với tháp đồng hồ và xe buýt hai tầng"
    >
      <defs>
        <clipPath id="clip">
          <path d="M50 390V260a230 230 0 1 1 460 0v130Z" />
        </clipPath>
      </defs>
      <g clipPath="url(#clip)">
        <path fill="#95d6de" d="M0 0h560v400H0z" />
        <circle cx="315" cy="206" r="142" fill="#ffd364" />
        <path
          fill="#fffdf3"
          d="M15 158q16-31 52-24q20-64 78-30q25 9 26 35q36-4 40 19ZM347 191q5-22 37-20q18-46 51-19q15 7 15 19q42-11 57 20Z"
        />
        <g stroke="#287178" fill="none" transform="translate(156 268)">
          <circle r="92" strokeWidth="4" />
          <circle r="86" />
          {repeat(20, (i) => (
            <g transform={"rotate(" + i * 18 + ")"}>
              <path d="M0 0L0 90" />
              <rect
                x="-7"
                y="-99"
                width="14"
                height="9"
                rx="4"
                fill="#164552"
              />
            </g>
          ))}
          <path strokeWidth="7" d="M-40 120L0 0l40 120" />
        </g>
        {repeat(16, (i) => (
          <path
            fill={i % 2 ? "#448b8c" : "#589e99"}
            d={"M" + i * 36 + " 390v-" + (88 + ((i * 43) % 75)) + "h36V390"}
          />
        ))}
        <g transform="translate(270 10)" fill="#153f48">
          <path d="M-39 390L-33 152H33L39 390" fill="#e39b47" />
          <path d="M0 0L5 46L22 94H-22L-5 46Z" />
          <path d="M-21 90h42v30h-42" fill="#f4ac50" />
          {repeat(5, (i) => (
            <rect x={i * 8 - 18} y="94" width="4" height="22" />
          ))}
          <path d="M-23 118H23L39 146H-39ZM-37 205h74v9h-74z" />
          <path d="M-35 150H35V204H-35Z" fill="#ffbb57" />
          <circle
            cy="177"
            r="25"
            fill="#fff9e4"
            stroke="#143f48"
            strokeWidth="4"
          />
          <path
            d="M0 162v15l-11 6"
            fill="none"
            stroke="#143f48"
            strokeWidth="3"
          />
          {repeat(7, (i) => (
            <rect
              x={i * 10 - 33}
              y="220"
              width="6"
              height="140"
              fill="#895333"
            />
          ))}
          <path d="M12 150H34V389H12Z" opacity=".14" />
        </g>
        <g fill="#164d50">
          {repeat(6, (i) => (
            <circle cx={388 + i * 27} cy={312 - (i % 3) * 18} r="39" />
          ))}
          <path d="M0 343h560v50H0z" />
        </g>
      </g>
      <path
        d="M21 391H535"
        stroke="#143d42"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <g transform="translate(87 264)">
        <rect width="238" height="109" rx="17" fill="#ee5540" />
        <path d="M0 54H238V61H0" fill="#ffce77" />
        {repeat(6, (i) => (
          <g fill="#143947">
            <rect x={10 + i * 37} y="10" width="32" height="34" rx="5" />
            <rect x={10 + i * 37} y="68" width="32" height="27" rx="3" />
          </g>
        ))}
        <rect x="157" y="65" width="36" height="44" fill="#143947" />
        {repeat(2, (i) => (
          <g transform={"translate(" + (46 + i * 151) + " 108)"}>
            <circle r="20" fill="#112f3d" />
            <circle r="9" fill="#fff2cf" />
          </g>
        ))}
        <rect x="227" y="87" width="12" height="10" rx="3" fill="#ffe083" />
      </g>
      <path
        d="M304 80q59-79 99-34q22 38-19 37q-31-3-7-30q26-26 94 2"
        stroke="#15474b"
        strokeDasharray="6 6"
        strokeWidth="2"
        fill="none"
      />
      <path fill="#f25942" d="M432 41L533 15L483 91L475 58Z" />
      <path fill="#af3a2c" d="M475 58L533 15L465 53L458 78Z" />
      <g transform="translate(6 19) rotate(-8 80 43)">
        <rect width="141" height="62" rx="21" fill="#fff" />
        <path d="M90 54l23 25-2-29" fill="white" />
        <text
          x="70"
          y="41"
          textAnchor="middle"
          fontSize="30"
          fontWeight="bold"
          fill="#144743"
        >
          Hello!
        </text>
      </g>
      <g transform="translate(354 211) rotate(7 95 32)">
        <rect width="185" height="58" rx="19" fill="#fff" />
        <path d="M25 47l-5 26 28-23" fill="white" />
        <text
          x="93"
          y="38"
          textAnchor="middle"
          fontSize="23"
          fontWeight="bold"
          fill="#144743"
        >
          こんにちは
        </text>
      </g>
    </svg>
  );
}
