function Card({ children, className = "" }) {
  return (
    <div className={`surface-card p-5 ${className}`}>
      {children}
    </div>
  );
}

export default Card;
