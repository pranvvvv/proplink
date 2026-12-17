import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Button } from "@astryxdesign/core/Button";
import { Logo } from "@/components/Logo";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <section className="flex max-w-md flex-col items-center gap-4 text-center">
        <Logo />
        <Heading level={1}>Page not found</Heading>
        <Text color="secondary">This link may be wrong or the listing was removed.</Text>
        <Button label="Go home" variant="primary" href="/" />
      </section>
    </main>
  );
}
