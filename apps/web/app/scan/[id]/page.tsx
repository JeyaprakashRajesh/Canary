import ScanLiveView from "../../components/ScanLiveView";

type ScanResultPageProps = {
  params: {
    id: string;
  };
};

export default function ScanResultPage({ params }: ScanResultPageProps) {
  return (
    <main className="page-wrap">
      <ScanLiveView scanId={params.id} />
    </main>
  );
}
