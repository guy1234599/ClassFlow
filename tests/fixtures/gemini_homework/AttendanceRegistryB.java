import java.util.Collection;
import java.util.HashSet;
import java.util.Set;

public final class AttendanceRegistryB {
    private final Set<String> studentIds = new HashSet<>();

    public boolean register(String studentId) {
        String normalized = studentId.trim();
        if (normalized.isEmpty()) {
            return false;
        }
        studentIds.add(normalized);
        return true;
    }

    public boolean isRegistered(String studentId) {
        return studentId != null
                && !studentId.isBlank()
                && studentIds.contains(studentId.trim());
    }

    public int count() {
        return studentIds.size();
    }

    public Collection<String> snapshot() {
        return studentIds;
    }
}