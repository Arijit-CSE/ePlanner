import { useNavigate, useParams } from "react-router-dom";
import { SearchX } from "lucide-react";
import { api } from "../lib/api.js";
import { useFetch, useTitle } from "../lib/hooks.js";
import LandingView, { LandingSkeleton } from "../components/LandingView.jsx";
import RegistrationForm from "../components/RegistrationForm.jsx";
import Logo from "../components/Logo.jsx";
import { Button, Empty } from "../components/ui.jsx";

export default function PublicEvent() {
  const { slug } = useParams();
  const nav = useNavigate();
  const { data, loading, error, reload } = useFetch(
    () =>
      api.get(`/api/public/events/${encodeURIComponent(slug)}`, {
        auth: false,
      }),
    [slug],
  );
  useTitle(data?.name || "Event");
  if (loading) return <LandingSkeleton />;
  if (error)
    return (
      <div
        style={{
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          padding: 20,
        }}
      >
        <div className="stack" style={{ alignItems: "center" }}>
          <Logo />
          <Empty
            icon={SearchX}
            title={
              error.status === 404
                ? "This event page is not available"
                : "We could not load this event"
            }
            text={
              error.status === 404
                ? "It may not be published yet, may have been removed, or the link is incorrect."
                : error.message
            }
            action={
              error.status === 404 ? (
                <Button to="/">Go to ePlanner</Button>
              ) : (
                <Button onClick={() => reload()}>Try again</Button>
              )
            }
          />
        </div>
      </div>
    );
  const submit = async (payload) => {
    const r = await api.post(
      `/api/public/events/${encodeURIComponent(slug)}/register`,
      payload,
      { auth: false },
    );
    nav(`/registration/${r.registrationId}`, { state: { fresh: true } });
  };
  return (
    <LandingView
      data={data}
      registration={
        <RegistrationForm
          data={data}
          onSubmit={submit}
          onRefresh={() => reload({ silent: true })}
        />
      }
    />
  );
}
