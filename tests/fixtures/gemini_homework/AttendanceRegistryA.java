import java.util.Collection;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

public final class AttendanceRegistryA {
    private final Set<String> studentIds = new HashSet<>();

    public boolean register(String studentId) {
        if (studentId == null || studentId.isBlank()) {
            return false;
        }
        return studentIds.add(studentId.trim());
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
        return Collections.unmodifiableSet(new HashSet<>(studentIds));
    }
}