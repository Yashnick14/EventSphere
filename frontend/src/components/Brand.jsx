import logo from "../assets/logos/logo.png";

export default function Brand() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="size-9 shrink-0 overflow-hidden rounded-full md:size-10">
        <img src={logo} alt="" className="size-full scale-[1.36]" />
      </span>
      <span className="logo text-lg md:text-2xl">EventSphere</span>
    </span>
  );
}
