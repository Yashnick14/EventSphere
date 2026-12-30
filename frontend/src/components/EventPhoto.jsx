const images = import.meta.glob("../assets/cinema/*.jpg", {
  eager: true,
  import: "default",
});

const photos = {
  Music: "concert",
  Theatre: "theatre",
  Workshops: "camera",
};

export default function EventPhoto({ event, banner = false }) {
  const name = photos[event.category] || "concert";
  const fallback = "/cinema/" + name + ".jpg";
  const image =
    (banner && event.bannerUrl) ||
    event.imageUrl ||
    images["../assets/cinema/" + event.eventId + ".jpg"] ||
    fallback;

  return (
    <img
      src={image}
      alt=""
      loading={banner ? "eager" : "lazy"}
      onError={(e) => {
        if (e.currentTarget.getAttribute("src") !== fallback)
          e.currentTarget.src = fallback;
      }}
      className={
        banner
          ? "absolute right-0 top-0 h-full w-full object-cover object-[50%_35%] sm:w-4/5"
          : "aspect-[1.96] w-full object-cover transition-transform duration-500 group-hover:scale-105"
      }
    />
  );
}
