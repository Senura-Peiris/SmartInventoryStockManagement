function PageHeader({
  title,
  description,
  action,
}) {
  return (
    <div className="flex flex-wrap justify-between items-center gap-4 mb-7">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          {title}
        </h1>

        <p className="muted-text text-sm mt-1">
          {description}
        </p>
      </div>

      {action && <div>{action}</div>}
    </div>
  );
}

export default PageHeader;
