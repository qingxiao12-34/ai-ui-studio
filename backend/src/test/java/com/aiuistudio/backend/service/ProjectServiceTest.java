package com.aiuistudio.backend.service;

import com.aiuistudio.backend.dto.CreateProjectRequest;
import com.aiuistudio.backend.dto.CreateVersionRequest;
import com.aiuistudio.backend.dto.UpdateProjectRequest;
import com.aiuistudio.backend.model.Project;
import com.aiuistudio.backend.model.ProjectVersion;
import com.aiuistudio.backend.repository.ProjectRepository;
import org.junit.jupiter.api.Test;

import java.util.NoSuchElementException;

import static org.junit.jupiter.api.Assertions.*;

class ProjectServiceTest {

    private ProjectService newService() {
        return new ProjectService(new ProjectRepository());
    }

    @Test
    void createProject_withDefaultNameWhenBlank() {
        ProjectService service = newService();

        Project p = service.create(new CreateProjectRequest("  ", "<h1>Hi</h1>", "prompt"));

        assertNotNull(p.getId());
        assertEquals("未命名项目", p.getName());
        assertEquals("<h1>Hi</h1>", p.getHtml());
        assertNotNull(p.getCreatedAt());
        assertNotNull(p.getUpdatedAt());
    }

    @Test
    void updateProject_andGet() {
        ProjectService service = newService();
        Project p = service.create(new CreateProjectRequest("demo", "<h1>A</h1>", "p"));

        Project updated = service.update(p.getId(), new UpdateProjectRequest("new-name", "<h1>B</h1>"));

        assertEquals("new-name", updated.getName());
        assertEquals("<h1>B</h1>", updated.getHtml());
        assertEquals("new-name", service.get(p.getId()).getName());
        assertEquals(1, service.list().size());
    }

    @Test
    void addVersion_listVersions_andRollback() {
        ProjectService service = newService();
        Project p = service.create(new CreateProjectRequest("demo", "<h1>v0</h1>", "init"));

        ProjectVersion v1 = service.addVersion(
                p.getId(),
                new CreateVersionRequest("<h1>v1</h1>", "p1", "first")
        );
        ProjectVersion v2 = service.addVersion(
                p.getId(),
                new CreateVersionRequest("<h1>v2</h1>", "p2", "second")
        );

        assertEquals(2, service.listVersions(p.getId()).size());
        assertEquals("second", service.listVersions(p.getId()).get(0).message());

        Project rolled = service.rollback(p.getId(), v1.id());
        assertEquals("<h1>v1</h1>", rolled.getHtml());

        assertEquals("<h1>v2</h1>", v2.html());
    }

    @Test
    void notFound_throwsNoSuchElementException() {
        ProjectService service = newService();

        assertThrows(NoSuchElementException.class, () -> service.get("not-exist"));
        assertThrows(NoSuchElementException.class, () ->
                service.update("not-exist", new UpdateProjectRequest("x", "y"))
        );
        assertThrows(NoSuchElementException.class, () -> service.delete("not-exist"));
    }

    @Test
    void deleteProject_removesFromList() {
        ProjectService service = newService();
        Project p = service.create(new CreateProjectRequest("demo", "<h1>A</h1>", "p"));

        service.delete(p.getId());

        assertTrue(service.list().isEmpty());
    }
}