import HeartIcon from "@/asset/heart.svg";

export default function Footer() {
  return (
    <footer className="bg-background border-t border-border text-center w-full py-4 mt-4">
      <h1 className="font-bold">
        Made by{" "}
        <a
          href="https://github.com/Siddhesh-Agarwal"
          target="_blank"
          rel="noreferrer"
          className="hover:underline text-blue-600"
        >
          Siddhesh Agarwal
        </a>{" "}
        with <img src={HeartIcon} alt="Heart" className="w-4 h-4 inline" />
      </h1>
    </footer>
  );
}
