import { Construction } from "lucide-react";
import PageHeader from "./PageHeader";
import Card from "./Card";

function ModulePlaceholder({ title, description }) {
  return (
    <>
      <PageHeader
        title={title}
        description={description}
      />

      <Card className="min-h-[320px] flex flex-col items-center justify-center text-center">
        <div className="w-16 h-16 rounded-2xl bg-blue-500/10 text-blue-500 flex items-center justify-center mb-5">
          <Construction size={30} />
        </div>

        <h2 className="font-bold text-lg">
          {title} Module
        </h2>

        <p className="muted-text text-sm mt-2 max-w-md">
          This module is included in the project foundation.
          Its complete functionality and database integration
          will be implemented in its development phase.
        </p>
      </Card>
    </>
  );
}

export default ModulePlaceholder;
