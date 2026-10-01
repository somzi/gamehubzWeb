import { cn } from '../../lib/utils';

interface ChartData {
    value: number;
    color: string;
}

interface CircularProgressProps {
    data?: ChartData[];
    percentage?: number;
    size?: number;
    strokeWidth?: number;
    color?: string;
    backgroundColor?: string;
    showText?: boolean;
    className?: string;
}

/**
 * Web port of gamehubz-mobile/src/components/ui/CircularProgress.tsx — react-native-svg
 * becomes inline SVG, same dash-offset arithmetic.
 */
export function CircularProgress({
    data,
    percentage = 0,
    size = 100,
    strokeWidth = 8,
    color = 'rgb(var(--primary))',
    backgroundColor = '#374151',
    showText = true,
    className,
}: CircularProgressProps) {
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;

    // If no data is provided, use the percentage fallback (backward compatibility)
    const renderData = data && data.length > 0
        ? data
        : [
            { value: percentage, color },
            { value: 100 - percentage, color: backgroundColor },
        ];

    const total = renderData.reduce((acc, curr) => acc + curr.value, 0);
    const actualTotal = total === 0 ? 1 : total; // Prevent division by zero

    let currentAngle = -90; // Start at top

    return (
        <div style={{ width: size, height: size }} className={cn('relative flex items-center justify-center', className)}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
                {/* Background circle for safety */}
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke={backgroundColor}
                    strokeWidth={strokeWidth}
                    fill="none"
                />

                {renderData.map((segment, index) => {
                    if (segment.value === 0) return null;

                    const segmentPercentage = segment.value / actualTotal;
                    const strokeDasharray = `${circumference} ${circumference}`;
                    const strokeDashoffset = circumference - segmentPercentage * circumference;

                    const rotation = currentAngle;
                    currentAngle += segmentPercentage * 360;

                    return (
                        <g key={index} transform={`rotate(${rotation} ${size / 2} ${size / 2})`}>
                            <circle
                                cx={size / 2}
                                cy={size / 2}
                                r={radius}
                                stroke={segment.color}
                                strokeWidth={strokeWidth}
                                strokeDasharray={strokeDasharray}
                                strokeDashoffset={strokeDashoffset}
                                strokeLinecap={renderData.length === 1 || segmentPercentage === 1 ? 'round' : 'butt'}
                                fill="none"
                            />
                        </g>
                    );
                })}
            </svg>

            {showText && (
                <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-ink font-bold text-xl">{percentage}%</span>
                </div>
            )}
        </div>
    );
}
